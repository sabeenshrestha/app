'use client'
import { useEffect, useState } from 'react'
import MobileVideoPlayer from './MobileVideoPlayer'
import { getDeviceInfo } from '../utils/deviceDetection'

interface VideoPlayerWrapperProps {
  video: any
  videos: any[]
  isOpen: boolean
  onClose: () => void
  onPrevious: () => void
  onNext: () => void
}

export default function VideoPlayerWrapper(props: VideoPlayerWrapperProps) {
  const [isMobile, setIsMobile] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const checkPlatform = async () => {
      try {
        const info = await getDeviceInfo()
        const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown'
        console.log('Platform detection:', {
          isNative: info.isNative,
          platform: info.platform,
          userAgent,
          isMobileDevice: info.isMobile
        })
        setIsMobile(info.isMobile)
        setIsLoading(false)
      } catch (error) {
        console.log('Platform detection failed, defaulting to web player:', error)
        setIsMobile(false)
        setIsLoading(false)
      }
    }

    checkPlatform()
  }, [])

  // Don't render anything while checking platform
  if (isLoading) {
    return null
  }

  // Use mobile player if detected as mobile platform
  if (isMobile) {
    return <MobileVideoPlayer {...props} />
  }

  // Fallback to original web VideoPlayer component
  // Note: We'll need to import this dynamically or create a fallback
  const { useState: useStateReact, useRef, useEffect: useEffectReact, useCallback } = require('react')
  const { HiX, HiChevronLeft, HiChevronRight, HiPlay, HiPause, HiVolumeUp, HiVolumeOff } = require('react-icons/hi')
  const { MdFullscreen, MdFullscreenExit } = require('react-icons/md')
  const { AiOutlineLoading3Quarters } = require('react-icons/ai')

  // Return a simplified web player for now
  // In a real implementation, you'd import the original VideoPlayer component here
  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center">
      <div className="text-white text-center">
        <p>Web video player would be here</p>
        <p className="text-sm text-gray-400 mt-2">Platform: Web</p>
        <button 
          onClick={props.onClose}
          className="mt-4 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded"
        >
          Close
        </button>
      </div>
    </div>
  )
}
