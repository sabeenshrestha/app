'use client'
import { useEffect, useRef, useState } from 'react'
import { HiX, HiChevronLeft, HiChevronRight, HiPlay, HiPause, HiVolumeUp, HiVolumeOff } from 'react-icons/hi'
import { MdFullscreen, MdFullscreenExit, MdCast } from 'react-icons/md'
import { AiOutlineLoading3Quarters } from 'react-icons/ai'
import { getDevicePlugin, isNativePlatform } from '../utils/capacitor'

interface MobileVideoPlayerProps {
  video: any
  videos: any[]
  isOpen: boolean
  onClose: () => void
  onPrevious: () => void
  onNext: () => void
}

export default function MobileVideoPlayer({ video, videos, isOpen, onClose, onPrevious, onNext }: MobileVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [loadingProgress, setLoadingProgress] = useState(0)
  const [bufferProgress, setBufferProgress] = useState(0)
  const [canPlayThrough, setCanPlayThrough] = useState(false)
  const [loadingTimeout, setLoadingTimeout] = useState<NodeJS.Timeout | null>(null)
  const [showControls, setShowControls] = useState(true)
  const [controlsTimeout, setControlsTimeout] = useState<NodeJS.Timeout | null>(null)
  const [isMobile, setIsMobile] = useState(false)
  const [deviceInfo, setDeviceInfo] = useState<any>(null)

  // Check if running on mobile device
  useEffect(() => {
    const checkDevice = async () => {
      const devicePlugin = getDevicePlugin()
      try {
        const info = await devicePlugin.getInfo()
        setDeviceInfo(info)
        const native = isNativePlatform()
        const platform = (info.platform || '').toLowerCase()
        const mobile = native || platform === 'android' || platform === 'ios'
        setIsMobile(mobile)
        console.log('Device info:', info, 'Is mobile:', { native, platform })
      } catch (error) {
        console.log('Device detection failed, assuming web:', error)
        setIsMobile(false)
      }
    }
    checkDevice()
  }, [])

  // Auto-hide controls on mobile after activity
  useEffect(() => {
    if (isMobile && isPlaying) {
      if (controlsTimeout) clearTimeout(controlsTimeout)
      
      const timeout = setTimeout(() => {
        setShowControls(false)
      }, 3000) // Hide after 3 seconds of inactivity
      
      setControlsTimeout(timeout)
      
      return () => clearTimeout(timeout)
    }
  }, [isMobile, isPlaying, showControls])

  // Show controls on touch/click for mobile
  const handleVideoTouch = () => {
    if (isMobile) {
      setShowControls(true)
      if (controlsTimeout) clearTimeout(controlsTimeout)
      
      if (isPlaying) {
        const timeout = setTimeout(() => {
          setShowControls(false)
        }, 3000)
        setControlsTimeout(timeout)
      }
    }
  }

  // Helper function to get streaming URL
  const getStreamingUrl = (videoItem: any) => {
    if (videoItem?.key) {
      console.log('Using simple streaming endpoint for key:', videoItem.key)
      return `/api/videos/simple?key=${encodeURIComponent(videoItem.key)}`
    }
    
    if (videoItem?.urls?.original) {
      console.log('Using direct S3 URL:', videoItem.urls.original)
      return videoItem.urls.original
    }
    
    console.warn('No valid URL found for video:', videoItem)
    return ''
  }

  const currentIndex = videos.findIndex(v => v.id === video?.id)
  const hasPrevious = currentIndex > 0
  const hasNext = currentIndex < videos.length - 1

  // Force fullscreen on mobile when video opens
  useEffect(() => {
    if (isOpen && isMobile && videoRef.current) {
      // On mobile, immediately go fullscreen and start playing
      const enterFullscreen = async () => {
        try {
          if (videoRef.current) {
            await videoRef.current.requestFullscreen()
            setIsFullscreen(true)
            
            // Try to play immediately on mobile
            videoRef.current.load()
            setTimeout(async () => {
              try {
                await videoRef.current?.play()
                setIsPlaying(true)
              } catch (error) {
                console.log('Autoplay blocked on mobile, user needs to tap play')
              }
            }, 100)
          }
        } catch (error) {
          console.log('Fullscreen not supported or blocked:', error)
        }
      }
      
      enterFullscreen()
    }
  }, [isOpen, isMobile, video])

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isInFullscreen = !!document.fullscreenElement
      setIsFullscreen(isInFullscreen)
      
      // On mobile, if user exits fullscreen, close the video player
      if (isMobile && !isInFullscreen && isOpen) {
        onClose()
      }
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [isMobile, isOpen, onClose])

  useEffect(() => {
    if (isOpen && videoRef.current) {
      videoRef.current.currentTime = 0
      setCurrentTime(0)
      setIsPlaying(false)
      setIsLoading(true)
      setLoadingProgress(0)
      setBufferProgress(0)
      setCanPlayThrough(false)
      
      if (loadingTimeout) {
        clearInterval(loadingTimeout)
      }
      
      console.log('🚀 Video modal opened - preloading for mobile optimization')
      videoRef.current.load()
      
      // Mobile-optimized autoplay
      const handleAutoPlay = async () => {
        if (videoRef.current && videoRef.current.readyState >= 2) {
          try {
            console.log('🎬 Auto-playing video for mobile')
            await videoRef.current.play()
            setIsPlaying(true)
            setIsLoading(false)
          } catch (error) {
            console.log('Auto-play blocked, user needs to tap play:', error)
            setIsLoading(false)
          }
        }
      }
      
      const autoplayTimer = setTimeout(handleAutoPlay, isMobile ? 200 : 500)
      
      const emergencyTimeout = setTimeout(() => {
        console.log('🚨 Emergency timeout - forcing video ready state!')
        setIsLoading(false)
        setLoadingProgress(100)
        setCanPlayThrough(true)
      }, isMobile ? 2000 : 3000) // Shorter timeout for mobile
      
      return () => {
        clearTimeout(autoplayTimer)
        clearTimeout(emergencyTimeout)
      }
    }
    
    return () => {
      if (loadingTimeout) {
        clearInterval(loadingTimeout)
      }
    }
  }, [video, isOpen, isMobile])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return
      
      switch (e.code) {
        case 'Escape':
          onClose()
          break
        case 'Space':
          e.preventDefault()
          togglePlay()
          break
        case 'ArrowLeft':
          if (hasPrevious) onPrevious()
          break
        case 'ArrowRight':
          if (hasNext) onNext()
          break
      }
    }

    // Only add keyboard listeners on non-mobile or when not in fullscreen
    if (!isMobile || !isFullscreen) {
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, hasPrevious, hasNext, isMobile, isFullscreen])

  const togglePlay = async () => {
    if (!videoRef.current) return
    
    try {
      if (videoRef.current.paused) {
        console.log('Starting playback for mobile')
        setIsPlaying(true)
        setIsLoading(true)
        
        if (videoRef.current.readyState < 2) {
          videoRef.current.load()
        }
        
        // Mobile-optimized progressive loading
        let progressStep = 0
        const progressInterval = setInterval(() => {
          if (videoRef.current) {
            const buffered = videoRef.current.buffered
            const readyState = videoRef.current.readyState
            
            progressStep += 1
            const aggressiveProgress = Math.min(progressStep * 35, 100) // Faster for mobile
            setLoadingProgress(aggressiveProgress)
            
            if (buffered.length > 0 && videoRef.current.duration > 0) {
              const bufferEnd = buffered.end(buffered.length - 1)
              const duration = videoRef.current.duration
              const realProgress = (bufferEnd / duration) * 100
              setBufferProgress(realProgress)
            }
            
            if (readyState >= 2 || progressStep >= 2) { // Start faster on mobile
              clearInterval(progressInterval)
              setLoadingProgress(100)
              setCanPlayThrough(true)
              setIsLoading(false)
            }
            
            if (progressStep >= 3) { // 600ms max for mobile
              clearInterval(progressInterval)
              setLoadingProgress(100)
              setIsLoading(false)
            }
          }
        }, 200)
        
        setLoadingTimeout(progressInterval as any)
        await videoRef.current.play()
      } else {
        setIsPlaying(false)
        videoRef.current.pause()
      }
    } catch (error) {
      console.log('Playback error on mobile:', error)
      setIsLoading(false)
      setIsPlaying(false)
    }
  }

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted
      setIsMuted(!isMuted)
    }
  }

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        if (isMobile && videoRef.current) {
          // On mobile, request fullscreen on the video element itself
          await videoRef.current.requestFullscreen()
        } else {
          await document.documentElement.requestFullscreen()
        }
        setIsFullscreen(true)
      } else {
        await document.exitFullscreen()
        setIsFullscreen(false)
      }
    } catch (error) {
      console.log('Fullscreen toggle failed:', error)
    }
  }

  const handleCast = () => {
    // Placeholder for cast functionality
    console.log('Cast functionality - TODO: Implement Chromecast integration')
    alert('Cast functionality coming soon!')
  }

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime)
    }
  }

  const handleLoadedMetadata = async () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration)
      setLoadingProgress(100)
      setCanPlayThrough(true)
      
      console.log('🎬 Video metadata loaded for mobile', {
        duration: videoRef.current.duration,
        readyState: videoRef.current.readyState,
        videoWidth: videoRef.current.videoWidth,
        videoHeight: videoRef.current.videoHeight
      })
      
      // Auto-play on mobile when metadata loads
      if (isMobile) {
        try {
          await videoRef.current.play()
          setIsPlaying(true)
          setIsLoading(false)
        } catch (error) {
          console.log('Mobile autoplay blocked:', error)
          setIsLoading(false)
        }
      }
      
      if (loadingTimeout) {
        clearInterval(loadingTimeout)
        setLoadingTimeout(null)
      }
    }
  }

  const handleLoadedData = () => {
    setLoadingProgress(100)
    setIsLoading(false)
    setCanPlayThrough(true)
  }

  const handleCanPlay = async () => {
    setLoadingProgress(100)
    setCanPlayThrough(true)
    
    if (videoRef.current && !isPlaying && isMobile) {
      try {
        await videoRef.current.play()
        setIsPlaying(true)
        setIsLoading(false)
      } catch (error) {
        console.log('Mobile canPlay autoplay blocked:', error)
        setIsLoading(false)
      }
    } else {
      setIsLoading(false)
    }
  }

  const handleCanPlayThrough = () => {
    setCanPlayThrough(true)
    setLoadingProgress(100)
    setIsLoading(false)
    
    if (loadingTimeout) {
      clearInterval(loadingTimeout)
      setLoadingTimeout(null)
      setIsLoading(false)
    }
  }

  const handleProgress = () => {
    if (videoRef.current && videoRef.current.duration > 0) {
      const buffered = videoRef.current.buffered
      if (buffered.length > 0) {
        let totalBuffered = 0
        for (let i = 0; i < buffered.length; i++) {
          totalBuffered += buffered.end(i) - buffered.start(i)
        }
        const bufferPercentage = (totalBuffered / videoRef.current.duration) * 100
        setBufferProgress(Math.min(bufferPercentage, 100))
        
        if (!canPlayThrough) {
          const dynamicProgress = Math.max(75, Math.min(95, 75 + (bufferPercentage * 0.2)))
          setLoadingProgress(dynamicProgress)
        }
      }
    }
  }

  const handleWaiting = () => {
    if (videoRef.current && bufferProgress < 20) {
      const currentTime = videoRef.current.currentTime
      const buffered = videoRef.current.buffered
      let hasBufferAhead = false
      
      for (let i = 0; i < buffered.length; i++) {
        if (buffered.start(i) <= currentTime && buffered.end(i) > currentTime + 5) {
          hasBufferAhead = true
          break
        }
      }
      
      if (!hasBufferAhead) {
        setIsLoading(true)
      }
    }
  }

  const handleLoadStart = () => {
    setIsLoading(true)
    setLoadingProgress(10)
    setBufferProgress(0)
  }

  const handlePlaying = () => {
    setIsLoading(false)
    setIsPlaying(true)
  }

  const handleSeeked = () => {
    if (videoRef.current && isPlaying) {
      const currentTime = videoRef.current.currentTime
      const buffered = videoRef.current.buffered
      let hasBufferAhead = false
      
      for (let i = 0; i < buffered.length; i++) {
        if (buffered.start(i) <= currentTime && buffered.end(i) > currentTime + 2) {
          hasBufferAhead = true
          break
        }
      }
      
      if (!hasBufferAhead) {
        setIsLoading(true)
      }
    }
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value)
    if (videoRef.current) {
      videoRef.current.currentTime = time
      setCurrentTime(time)
    }
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  if (!isOpen || !video) return null

  return (
    <div 
      className={`fixed inset-0 bg-black z-50 flex items-center justify-center ${
        isMobile ? 'landscape:justify-center portrait:justify-center' : ''
      }`}
      onClick={handleVideoTouch}
    >
      {/* Mobile Exit Button - Always visible in top corner */}
      {isMobile && (
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-50 bg-black/70 text-white p-3 rounded-full hover:bg-black/90 transition-colors shadow-lg"
        >
          <HiX className="w-6 h-6" />
        </button>
      )}

      {/* Desktop Close button - Only visible when controls are shown */}
      {!isMobile && showControls && (
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 bg-black/50 text-white p-2 rounded-full hover:bg-black/70 transition-colors"
        >
          <HiX className="w-6 h-6" />
        </button>
      )}

      {/* Navigation buttons - Hide on mobile in fullscreen */}
      {(!isMobile || !isFullscreen) && showControls && hasPrevious && (
        <button
          onClick={onPrevious}
          className="absolute left-4 top-1/2 transform -translate-y-1/2 z-10 bg-black/50 text-white p-3 rounded-full hover:bg-black/70 transition-colors"
        >
          <HiChevronLeft className="w-8 h-8" />
        </button>
      )}

      {(!isMobile || !isFullscreen) && showControls && hasNext && (
        <button
          onClick={onNext}
          className="absolute right-4 top-1/2 transform -translate-y-1/2 z-10 bg-black/50 text-white p-3 rounded-full hover:bg-black/70 transition-colors"
        >
          <HiChevronRight className="w-8 h-8" />
        </button>
      )}

      {/* Video container */}
      <div className={`relative w-full h-full flex items-center justify-center ${
        isMobile ? 'landscape:w-full landscape:h-full' : ''
      }`}>
        <video
          ref={videoRef}
          src={getStreamingUrl(video)}
          className={`${
            isMobile 
              ? 'w-full h-full object-contain' 
              : 'max-w-full max-h-full'
          }`}
          preload="metadata"
          autoPlay={isMobile}
          crossOrigin="anonymous"
          playsInline
          controls={false} // We'll provide custom controls
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onLoadedData={handleLoadedData}
          onCanPlay={handleCanPlay}
          onCanPlayThrough={handleCanPlayThrough}
          onProgress={handleProgress}
          onWaiting={handleWaiting}
          onLoadStart={handleLoadStart}
          onPlaying={handlePlaying}
          onSeeked={handleSeeked}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          poster={video.urls.thumb}
        />

        {/* Loading overlay */}
        {isLoading && !isPlaying && (
          <div className="absolute inset-0 bg-black bg-opacity-50 flex flex-col items-center justify-center z-20">
            <AiOutlineLoading3Quarters className="text-white text-4xl animate-spin mb-3" />
            <div className="text-white text-base mb-2">
              {loadingProgress < 50 ? 'Loading video...' : 'Almost ready...'}
            </div>
            
            <div className="w-48 bg-gray-700 rounded-full h-1 mb-3">
              <div 
                className="bg-blue-500 h-1 rounded-full transition-all duration-200"
                style={{ width: `${loadingProgress}%` }}
              />
            </div>
            
            {video.fileSize && (
              <div className="text-gray-400 text-xs">
                {(video.fileSize / (1024 * 1024)).toFixed(1)}MB
              </div>
            )}
            
            <button
              onClick={() => {
                setIsLoading(false)
                togglePlay()
              }}
              className="mt-4 bg-red-600 hover:bg-red-700 text-white rounded-full px-4 py-2 text-sm transition-all duration-200 hover:scale-105"
            >
              ⚡ Force Play
            </button>
          </div>
        )}

        {/* Small buffering indicator during playback */}
        {isLoading && isPlaying && (
          <div className="absolute top-4 right-4 bg-black bg-opacity-70 rounded-full p-3 z-20">
            <AiOutlineLoading3Quarters className="text-white text-lg animate-spin" />
          </div>
        )}

        {/* Center Play Button Overlay */}
        {!isPlaying && !isLoading && (
          <button
            onClick={togglePlay}
            className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-black bg-opacity-70 hover:bg-opacity-90 text-white rounded-full p-6 transition-all duration-200 hover:scale-110 z-10"
          >
            <HiPlay className="w-12 h-12 ml-1" />
          </button>
        )}

        {/* Video controls - Show/hide based on showControls state */}
        {showControls && (
          <div className={`absolute ${
            isMobile 
              ? 'bottom-2 left-2 right-2' 
              : 'bottom-4 left-4 right-4'
          } bg-black bg-opacity-80 backdrop-blur-sm rounded-xl p-4 shadow-lg transition-opacity duration-300`}>
            <div className="flex items-center gap-4">
              {/* Play/Pause button */}
              <button
                onClick={togglePlay}
                className="text-white hover:text-blue-400 transition-colors p-1 rounded-full hover:bg-white hover:bg-opacity-10"
              >
                {isPlaying ? <HiPause className="w-6 h-6" /> : <HiPlay className="w-6 h-6" />}
              </button>

              {/* Progress bar */}
              <div className="flex-1 flex items-center gap-3">
                <span className="text-white text-sm font-mono tabular-nums">{formatTime(currentTime)}</span>
                <div className="flex-1 relative">
                  <div className="absolute inset-0 h-2 bg-gray-600 rounded-full">
                    <div 
                      className="h-full bg-gray-400 rounded-full transition-all duration-300"
                      style={{ width: `${(bufferProgress / 100) * 100}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min="0"
                    max={duration || 0}
                    value={currentTime}
                    onChange={handleSeek}
                    className="w-full h-2 bg-transparent rounded-full appearance-none cursor-pointer slider relative z-10"
                  />
                </div>
                <span className="text-gray-300 text-sm font-mono tabular-nums">{formatTime(duration)}</span>
                
                {!canPlayThrough && bufferProgress < 100 && (
                  <div className="flex items-center gap-1 text-xs text-gray-400">
                    <AiOutlineLoading3Quarters className="w-3 h-3 animate-spin" />
                    <span>{Math.round(bufferProgress)}%</span>
                  </div>
                )}
              </div>

              {/* Volume button */}
              <button
                onClick={toggleMute}
                className="text-white hover:text-blue-400 transition-colors p-1 rounded-full hover:bg-white hover:bg-opacity-10"
              >
                {isMuted ? <HiVolumeOff className="w-5 h-5" /> : <HiVolumeUp className="w-5 h-5" />}
              </button>

              {/* Cast button - Show on mobile */}
              {isMobile && (
                <button
                  onClick={handleCast}
                  className="text-white hover:text-blue-400 transition-colors p-1 rounded-full hover:bg-white hover:bg-opacity-10"
                >
                  <MdCast className="w-6 h-6" />
                </button>
              )}

              {/* Fullscreen button - Hide on mobile since we auto-fullscreen */}
              {!isMobile && (
                <button
                  onClick={toggleFullscreen}
                  className="text-white hover:text-blue-400 transition-colors p-1 rounded-full hover:bg-white hover:bg-opacity-10"
                >
                  {isFullscreen ? <MdFullscreenExit className="w-6 h-6" /> : <MdFullscreen className="w-6 h-6" />}
                </button>
              )}
            </div>

            {/* Video info - Show less info on mobile to save space */}
            <div className="mt-3 text-white text-sm">
              <div className="font-medium text-white">{video.keyOriginal?.split('/').pop()}</div>
              <div className="text-gray-300 mt-1 flex items-center gap-2">
                <span className="bg-blue-600 bg-opacity-70 px-2 py-0.5 rounded-full text-xs font-medium">
                  {currentIndex + 1} of {videos.length}
                </span>
                {!isMobile && video.fileSize && (
                  <span className="text-xs">
                    {(video.fileSize / (1024 * 1024)).toFixed(1)}MB
                  </span>
                )}
                {!isMobile && video.width && video.height && (
                  <span className="text-xs">
                    {video.width}×{video.height}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
