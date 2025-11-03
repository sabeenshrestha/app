const MOBILE_USER_AGENT_REGEX = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i

export type BasicDeviceInfo = {
  platform?: string
  model?: string
  operatingSystem?: string
  osVersion?: string
  webViewVersion?: string
  [key: string]: any
}

export type CapacitorLike = {
  isNativePlatform?: () => boolean
  Plugins?: {
    Device?: DevicePluginLike
  }
}

export type DevicePluginLike = {
  getInfo: () => Promise<BasicDeviceInfo>
}

const fallbackDeviceInfo = (): BasicDeviceInfo => {
  const defaultInfo: BasicDeviceInfo = {
    platform: 'web',
    model: 'unknown',
    operatingSystem: 'web',
    osVersion: 'unknown'
  }

  if (typeof navigator === 'undefined') {
    return defaultInfo
  }

  const userAgent = navigator.userAgent.toLowerCase()

  if (userAgent.includes('android')) {
    return {
      platform: 'android',
      model: 'unknown',
      operatingSystem: 'android',
      osVersion: 'unknown'
    }
  }

  if (userAgent.includes('iphone') || userAgent.includes('ipad') || userAgent.includes('ipod')) {
    return {
      platform: 'ios',
      model: 'unknown',
      operatingSystem: 'ios',
      osVersion: 'unknown'
    }
  }

  return defaultInfo
}

export const getCapacitor = (): CapacitorLike => {
  if (typeof window !== 'undefined' && (window as any).Capacitor) {
    return (window as any).Capacitor as CapacitorLike
  }

  return {}
}

export const getDevicePlugin = (): DevicePluginLike => {
  const capacitor = getCapacitor()
  const plugin = capacitor.Plugins?.Device

  if (plugin && typeof plugin.getInfo === 'function') {
    return plugin as DevicePluginLike
  }

  return {
    async getInfo() {
      return fallbackDeviceInfo()
    }
  }
}

export const isNativePlatform = (): boolean => {
  const capacitor = getCapacitor()
  try {
    return typeof capacitor.isNativePlatform === 'function' ? !!capacitor.isNativePlatform() : false
  } catch {
    return false
  }
}

export const isMobileUserAgent = (): boolean => {
  if (typeof navigator === 'undefined') {
    return false
  }

  return MOBILE_USER_AGENT_REGEX.test(navigator.userAgent)
}
