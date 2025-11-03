import { getDevicePlugin, isMobileUserAgent, isNativePlatform } from './capacitor'

export interface DeviceInfo {
  isMobile: boolean
  isNative: boolean
  platform: string
  model: string
  operatingSystem: string
  osVersion: string
  webViewVersion?: string
}

export async function getDeviceInfo(): Promise<DeviceInfo> {
  const devicePlugin = getDevicePlugin()
  try {
    const info = await devicePlugin.getInfo()
    const rawPlatform = info.platform ?? 'web'
    const platform = typeof rawPlatform === 'string' ? rawPlatform : 'web'
    const normalizedPlatform = platform.toLowerCase()
    const isNative = isNativePlatform()
    const mobileAgent = isMobileUserAgent()
    
    // Determine if this is a mobile device
    const isMobileDevice = isNative || 
                          normalizedPlatform === 'android' || 
                          normalizedPlatform === 'ios' ||
                          mobileAgent
    
    return {
      isMobile: isMobileDevice,
      isNative,
      platform,
      model: info.model ?? 'unknown',
      operatingSystem: info.operatingSystem ?? platform,
      osVersion: info.osVersion ?? 'unknown',
      webViewVersion: info.webViewVersion
    }
  } catch (error) {
    console.log('Device info detection failed:', error)
    
    // Fallback detection
    const isMobileUA = isMobileUserAgent()
    
    return {
      isMobile: isMobileUA,
      isNative: false,
      platform: 'web',
      model: 'unknown',
      operatingSystem: 'unknown',
      osVersion: 'unknown'
    }
  }
}

export function isMobileDevice(): boolean {
  if (isNativePlatform()) {
    return true
  }

  return isMobileUserAgent()
}

export function isCapacitorApp(): boolean {
  return isNativePlatform()
}
