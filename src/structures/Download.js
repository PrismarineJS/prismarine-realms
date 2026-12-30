const debug = require('debug')('prismarine-realms')
const fs = require('fs').promises
const fetch = require('node-fetch')

module.exports = class Download {
  #api
  constructor (api, data) {
    this.#api = api
    this.downloadUrl = data.downloadLink ?? data.downloadUrl
    if (this.#api.platform === 'bedrock') {
      this.token = data.token
      this.size = data.size
      this.fileExtension = '.mcworld'
    } else {
      this.resourcePackUrl = data.resourcePackUrl
      this.resourcePackHash = data.resourcePackHash
      this.fileExtension = '.tar.gz'
    }
  }

  async writeToDirectory (directory) {
    return this.#downloadWorld().then(buffer => fs.writeFile(`${directory}/world${this.fileExtension}`, buffer))
  }

  async getBuffer () {
    return this.#downloadWorld()
  }

  async #downloadWorld (retries = 0) {
    const res = await fetch(this.downloadUrl, {
      headers: (this.token) ? { Authorization: `Bearer ${this.token}` } : {}
    })

    if (!res.ok) {
      const maxRetries = this.#api.rest?.maxRetries ?? 4
      if (res.status >= 500 && res.status < 600 && retries < maxRetries) {
        const delay = Math.pow(2, retries) * 1000
        debug('download retry', retries, 'in', delay, 'ms')
        await new Promise(resolve => setTimeout(resolve, delay))
        return this.#downloadWorld(retries + 1)
      }
      throw new Error(`Failed to download world: ${res.status} ${res.statusText}`)
    }

    return await res.buffer()
  }
}
