import { isSafari, isWebkit, isChrome, isFirefox } from './utils'

export const XpraOffscreenWorker = {
  isSafariVersionSupported(): boolean {
    const match = navigator.userAgent.match(/version\/(\d+\.\d+)/i)
    if (match && match[1]) {
      const version = parseFloat(match[1])
      return version >= 999.9
    }
    return false
  },

  isFirefoxVersionSupported(): boolean {
    const match = navigator.userAgent.match(/firefox\/(\d+)/i)
    if (match && match[1]) {
      const version = parseInt(match[1], 10)
      return version >= 108
    }
    return false
  },

  isAvailable(ssl: boolean): boolean {
    if (isSafari() && !this.isSafariVersionSupported()) {
      console.log('offscreen canvas is not supported with this version of Safari')
      return false
    }

    if (isWebkit() && !isChrome()) {
      console.log('offscreen canvas is not supported with this webkit browser')
      return false
    }

    if (isFirefox() && !this.isFirefoxVersionSupported()) {
      console.log('offscreen canvas is not supported with this version of Firefox')
      return false
    }

    if (isChrome() && !ssl) {
      console.log('offscreen canvas requires https with Chrome')
      return false
    }

    if (typeof OffscreenCanvas !== 'undefined') {
      try {
        new OffscreenCanvas(256, 256)
        console.log('offscreen canvas is available with', navigator.userAgent)
        return true
      } catch (error) {
        console.warn('unable to instantiate an offscreen canvas:', error)
      }
    }
    console.warn(
      'Offscreen decoding is not available. Please consider using ' +
      'Google Chrome, Firefox >= 108 for better performance.'
    )
    return false
  },
}
