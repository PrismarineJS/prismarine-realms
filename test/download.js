/* eslint-env mocha */
const nock = require('nock')

const { expect, use } = require('chai')
const chaiAsPromised = require('chai-as-promised')

use(chaiAsPromised)

const Download = require('../src/structures/Download')

describe('Download', () => {
  const host = 'https://downloads.example.com'
  const path = '/world.tar.gz'
  const url = `${host}${path}`

  it('downloads the world buffer and sends Authorization header when token is set', async () => {
    const scope = nock(host)
      .get(path)
      .matchHeader('Authorization', 'Bearer test-token')
      .reply(200, Buffer.from('world-data'))

    const download = new Download({ platform: 'bedrock', rest: { maxRetries: 1 } }, {
      downloadUrl: url,
      token: 'test-token',
      size: 10
    })

    const buffer = await download.getBuffer()
    expect(buffer).to.deep.equal(Buffer.from('world-data'))
    expect(scope.isDone()).to.equal(true)
  })

  it('retries transient 5xx responses and succeeds', async () => {
    const scope = nock(host)
      .get(path)
      .reply(500, 'Internal Server Error')
      .get(path)
      .reply(200, Buffer.from('recovered-world'))

    const download = new Download({ platform: 'java', rest: { maxRetries: 2 } }, {
      downloadLink: url
    })

    const buffer = await download.getBuffer()
    expect(buffer).to.deep.equal(Buffer.from('recovered-world'))
    expect(scope.isDone()).to.equal(true)
  })

  it('throws after exhausting maxRetries on persistent 500 responses', async () => {
    const scope = nock(host)
      .get(path)
      .times(2)
      .reply(500, 'Internal Server Error')

    const download = new Download({ platform: 'java', rest: { maxRetries: 1 } }, {
      downloadLink: url
    })

    await expect(download.getBuffer()).to.be.rejectedWith('Failed to download world: 500')
    expect(scope.isDone()).to.equal(true)
  })

  it('does not retry 4xx responses', async () => {
    const scope = nock(host)
      .get(path)
      .reply(404, 'Not Found')

    const download = new Download({ platform: 'java', rest: { maxRetries: 3 } }, {
      downloadLink: url
    })

    await expect(download.getBuffer()).to.be.rejectedWith('Failed to download world: 404')
    expect(scope.isDone()).to.equal(true)
  })
})
