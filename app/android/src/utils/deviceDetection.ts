import { Capacitor } from '@capacitor/core'
import { Device } from '@capacitor/device'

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
  try {
    const isNative = Capacitor.isNativePlatform()
    const info = await Device.getInfo()
    
    // Determine if this is a mobile device
    const isMobileDevice = isNative || 
                          info.platform === 'android' || 
                          info.platform === 'ios' ||
                          /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
    
    return {
      isMobile: isMobileDevice,
      isNative,
      platform: info.platform,
      model: info.model,
      operatingSystem: info.operatingSystem,
      osVersion: info.osVersion,
      webViewVersion: info.webViewVersion
    }
  } catch (error) {
    console.log('Device info detection failed:', error)
    
    // Fallback detection
    const isMobileUA = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
    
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
  try {
    const isNative = Capacitor.isNativePlatform()
    return isNative || /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
  } catch {
    return /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
  }
}

export function isCapacitorApp(): boolean {
  try {
    return Capacitor.isNativePlatform()
  } catch {
    return false
  }
}