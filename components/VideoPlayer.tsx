'use client'
import { useEffect, useRef, useState } from 'react'
import { HiX, HiChevronLeft, HiChevronRight, HiPlay, HiPause, HiVolumeUp, HiVolumeOff } from 'react-icons/hi'
import { MdFullscreen, MdFullscreenExit } from 'react-icons/md'
import { AiOutlineLoading3Quarters } from 'react-icons/ai'

interface VideoPlayerProps {
  video: any
  videos: any[]
  isOpen: boolean
  onClose: () => void
  onPrevious: () => void
  onNext: () => void
}

export default function VideoPlayer({ video, videos, isOpen, onClose, onPrevious, onNext }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isLoading, setIsLoading] = useState(false) // Start as false for instant modal
  const [loadingProgress, setLoadingProgress] = useState(0)
  const [bufferProgress, setBufferProgress] = useState(0)
  const [canPlayThrough, setCanPlayThrough] = useState(false)
  const [loadingTimeout, setLoadingTimeout] = useState<NodeJS.Timeout | null>(null)

  // Helper function to get streaming URL (YouTube/Vimeo style)
  const getStreamingUrl = (videoItem: any) => {
    // Try simple streaming endpoint first if we have the key
    if (videoItem?.key) {
      console.log('Using simple streaming endpoint for key:', videoItem.key)
      return `/api/videos/simple?key=${encodeURIComponent(videoItem.key)}`
    }
    
    // Fall back to direct URLs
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

  // Preload next and previous videos for instant navigation (YouTube style)
  useEffect(() => {
    if (isOpen && !isLoading) {
      // Preload next video metadata only (not full video)
      if (hasNext && videos[currentIndex + 1]) {
        const nextVideo = document.createElement('video')
        nextVideo.src = getStreamingUrl(videos[currentIndex + 1])
        nextVideo.preload = 'metadata' // Just get video info, not content
      }
      
      // Preload previous video metadata only
      if (hasPrevious && videos[currentIndex - 1]) {
        const prevVideo = document.createElement('video')
        prevVideo.src = getStreamingUrl(videos[currentIndex - 1])
        prevVideo.preload = 'metadata'
      }
    }
  }, [isOpen, isLoading, currentIndex, hasNext, hasPrevious, videos])

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  useEffect(() => {
    if (isOpen && videoRef.current) {
      videoRef.current.currentTime = 0
      setCurrentTime(0)
      setIsPlaying(false)
      setIsLoading(true) // Show loading for autoplay
      setLoadingProgress(0)
      setBufferProgress(0)
      setCanPlayThrough(false)
      
      // Clear any existing timeout
      if (loadingTimeout) {
        clearInterval(loadingTimeout)
      }
      
      // YouTube optimization: Start preloading metadata immediately
      console.log('🚀 Video modal opened - preloading metadata for autoplay')
      videoRef.current.load() // Start loading metadata immediately
      
      // Auto-play once metadata is loaded
      const handleAutoPlay = async () => {
        if (videoRef.current && videoRef.current.readyState >= 2) {
          try {
            console.log('🎬 Auto-playing video on modal open')
            await videoRef.current.play()
            setIsPlaying(true)
            setIsLoading(false)
          } catch (error) {
            console.log('Auto-play blocked by browser, user needs to click play:', error)
            setIsLoading(false)
          }
        }
      }
      
      // Try autoplay after a short delay to let metadata load
      const autoplayTimer = setTimeout(handleAutoPlay, 500)
      
      // Emergency timeout: Force ready state after 3 seconds max
      const emergencyTimeout = setTimeout(() => {
        console.log('🚨 Emergency timeout - forcing video ready state!')
        setIsLoading(false)
        setLoadingProgress(100)
        setCanPlayThrough(true)
      }, 3000) // 3 second absolute maximum
      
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
  }, [video, isOpen])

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

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, hasPrevious, hasNext])

  const togglePlay = async () => {
    if (!videoRef.current) return
    
    try {
      if (videoRef.current.paused) {
        console.log('Starting playback with YouTube-style progressive loading')
        setIsPlaying(true)
        setIsLoading(true)
        
        // YouTube strategy: Start with small buffer, expand as needed
        if (videoRef.current.readyState < 2) { // If metadata not loaded
          console.log('Loading metadata first...')
          videoRef.current.load() // Force load to start
        }
        
        // Aggressive YouTube-style instant playback - don't wait for buffering!
        let progressStep = 0
        const progressInterval = setInterval(() => {
          if (videoRef.current) {
            const buffered = videoRef.current.buffered
            const readyState = videoRef.current.readyState
            
            progressStep += 1
            
            // Aggressive progress ramping (YouTube doesn't wait)
            const aggressiveProgress = Math.min(progressStep * 30, 100) // Hit 100% in ~3 steps
            setLoadingProgress(aggressiveProgress)
            
            if (buffered.length > 0 && videoRef.current.duration > 0) {
              // Real buffer progress from streaming
              const bufferEnd = buffered.end(buffered.length - 1)
              const duration = videoRef.current.duration
              const realProgress = (bufferEnd / duration) * 100
              setBufferProgress(realProgress)
              
              console.log('Buffer status:', bufferEnd.toFixed(1), 'seconds,', realProgress.toFixed(1), '%')
            }
            
            // YouTube strategy: Don't wait - start playing ASAP!
            if (readyState >= 2 || progressStep >= 3) { // HAVE_CURRENT_DATA or 600ms max
              clearInterval(progressInterval)
              setLoadingProgress(100)
              setCanPlayThrough(true)
              setIsLoading(false)
              console.log('🚀 Starting playback immediately! ReadyState:', readyState, 'Steps:', progressStep)
            }
            
            // Absolute maximum wait time - 1 second
            if (progressStep >= 5) { // 1 second absolute max
              clearInterval(progressInterval)
              setLoadingProgress(100)
              setIsLoading(false)
              console.log('⚡ Force starting playback - no more waiting!')
            }
          }
        }, 200) // Fast UI updates
        
        setLoadingTimeout(progressInterval as any)
        
        await videoRef.current.play()
        console.log('Video playback started')
      } else {
        setIsPlaying(false)
        videoRef.current.pause()
        console.log('Video paused')
      }
    } catch (error) {
      console.log('Playback error, implementing YouTube-style retry:', error)
      setIsLoading(false)
      
      // YouTube-style retry with exponential backoff
      setTimeout(() => {
        if (videoRef.current) {
          setIsLoading(true)
          console.log('Retrying with fresh connection...')
          
          // Force reload the video element with fresh streaming URL
          videoRef.current.src = ''
          videoRef.current.load()
          
          setTimeout(() => {
            if (videoRef.current) {
              videoRef.current.src = getStreamingUrl(video)
              videoRef.current.load()
              
              setTimeout(async () => {
                try {
                  await videoRef.current?.play()
                  setIsPlaying(true)
                  console.log('Retry successful')
                } catch (retryError) {
                  console.log('Retry failed, user may need to try again:', retryError)
                  setIsLoading(false)
                  setIsPlaying(false)
                }
              }, 500)
            }
          }, 100)
        }
      }, 1000)
    }
  }

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted
      setIsMuted(!isMuted)
    }
  }

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen()
      setIsFullscreen(true)
    } else {
      document.exitFullscreen()
      setIsFullscreen(false)
    }
  }

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime)
    }
  }

  const handleLoadedMetadata = async () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration)
      setLoadingProgress(100) // Metadata loaded - READY NOW!
      setCanPlayThrough(true)
      
      console.log('🎬 Video metadata loaded - attempting autoplay!', {
        duration: videoRef.current.duration,
        readyState: videoRef.current.readyState,
        videoWidth: videoRef.current.videoWidth,
        videoHeight: videoRef.current.videoHeight
      })
      
      // Auto-play when metadata is loaded
      try {
        await videoRef.current.play()
        setIsPlaying(true)
        setIsLoading(false)
        console.log('✅ Autoplay successful!')
      } catch (error) {
        console.log('❌ Autoplay blocked by browser:', error)
        setIsLoading(false)
        // Don't set error state, just let user manually play
      }
      
      // Clear the timeout since we got metadata
      if (loadingTimeout) {
        clearInterval(loadingTimeout)
        setLoadingTimeout(null)
      }
    }
  }

  const handleLoadedData = () => {
    setLoadingProgress(100) // First frame loaded - INSTANT!
    setIsLoading(false) // Stop loading immediately
    setCanPlayThrough(true)
    console.log('🎯 First frame loaded - STARTING PLAYBACK NOW!')
  }

  const handleCanPlay = async () => {
    setLoadingProgress(100) // Can start playing NOW
    setCanPlayThrough(true)
    console.log('Video ready to play - attempting autoplay')
    
    // Attempt autoplay if not already playing
    if (videoRef.current && !isPlaying) {
      try {
        await videoRef.current.play()
        setIsPlaying(true)
        setIsLoading(false)
        console.log('✅ Autoplay on canPlay successful!')
      } catch (error) {
        console.log('❌ Autoplay blocked on canPlay:', error)
        setIsLoading(false)
      }
    } else {
      setIsLoading(false)
    }
  }

  const handleCanPlayThrough = () => {
    setCanPlayThrough(true)
    setLoadingProgress(100) // Fully buffered
    setIsLoading(false) // YouTube style: stop loading when ready to play through
    console.log('Video fully buffered and ready for seamless playback')
    
    // Clear any remaining loading timeouts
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
        // Calculate total buffered amount
        let totalBuffered = 0
        for (let i = 0; i < buffered.length; i++) {
          totalBuffered += buffered.end(i) - buffered.start(i)
        }
        const bufferPercentage = (totalBuffered / videoRef.current.duration) * 100
        setBufferProgress(Math.min(bufferPercentage, 100))
        
        // Update loading progress based on how much is buffered
        if (!canPlayThrough) {
          const dynamicProgress = Math.max(75, Math.min(95, 75 + (bufferPercentage * 0.2)))
          setLoadingProgress(dynamicProgress)
        }
      }
    }
  }

  const handleWaiting = () => {
    // Show loading only if we don't have enough buffer ahead
    if (videoRef.current && bufferProgress < 20) {
      const currentTime = videoRef.current.currentTime
      const buffered = videoRef.current.buffered
      let hasBufferAhead = false
      
      // Check if we have buffer ahead of current position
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
    setLoadingProgress(10) // Start with some progress immediately
    setBufferProgress(0)
  }

  const handlePlaying = () => {
    // Video started playing successfully, hide loading overlay
    setIsLoading(false)
    setIsPlaying(true)
  }

  const handleSeeked = () => {
    // After seeking, check if we have enough buffer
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
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center">
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 z-10 bg-black/50 text-white p-2 rounded-full hover:bg-black/70 transition-colors"
      >
        <HiX className="w-6 h-6" />
      </button>

      {/* Navigation buttons */}
      {hasPrevious && (
        <button
          onClick={onPrevious}
          className="absolute left-4 top-1/2 transform -translate-y-1/2 z-10 bg-black/50 text-white p-3 rounded-full hover:bg-black/70 transition-colors"
        >
          <HiChevronLeft className="w-8 h-8" />
        </button>
      )}

      {hasNext && (
        <button
          onClick={onNext}
          className="absolute right-4 top-1/2 transform -translate-y-1/2 z-10 bg-black/50 text-white p-3 rounded-full hover:bg-black/70 transition-colors"
        >
          <HiChevronRight className="w-8 h-8" />
        </button>
      )}

      {/* Video container */}
      <div className="relative w-full h-full flex items-center justify-center">
        <video
          ref={videoRef}
          src={getStreamingUrl(video)}
          className="max-w-full max-h-full"
          preload="metadata"
          autoPlay
          crossOrigin="anonymous"
          playsInline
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

        {/* Loading overlay - YouTube style: minimal and fast */}
        {isLoading && !isPlaying && (
          <div className="absolute inset-0 bg-black bg-opacity-50 flex flex-col items-center justify-center z-20">
            <AiOutlineLoading3Quarters className="text-white text-4xl animate-spin mb-3" />
            <div className="text-white text-base mb-2">
              {loadingProgress < 50 ? 'Loading video...' : 'Almost ready...'}
            </div>
            
            {/* Simplified progress bar */}
            <div className="w-48 bg-gray-700 rounded-full h-1 mb-3">
              <div 
                className="bg-blue-500 h-1 rounded-full transition-all duration-200"
                style={{ width: `${loadingProgress}%` }}
              />
            </div>
            
            {/* File size info */}
            {video.fileSize && (
              <div className="text-gray-400 text-xs">
                {(video.fileSize / (1024 * 1024)).toFixed(1)}MB
              </div>
            )}
            
            {/* Emergency play button - force start after short wait */}
            <button
              onClick={() => {
                console.log('🆘 Force starting video playback!')
                setIsLoading(false)
                togglePlay()
              }}
              className="mt-4 bg-red-600 hover:bg-red-700 text-white rounded-full px-4 py-2 text-sm transition-all duration-200 hover:scale-105"
            >
              ⚡ Force Play
            </button>
            
            <div className="text-gray-400 text-xs mt-2">
              Click "Force Play" if video takes too long
            </div>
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

        {/* Video controls */}
        <div className="absolute bottom-4 left-4 right-4 bg-black bg-opacity-80 backdrop-blur-sm rounded-xl p-4 shadow-lg">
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
                {/* Buffer progress background */}
                <div className="absolute inset-0 h-2 bg-gray-600 rounded-full">
                  <div 
                    className="h-full bg-gray-400 rounded-full transition-all duration-300"
                    style={{ width: `${(bufferProgress / 100) * 100}%` }}
                  />
                </div>
                {/* Seek bar */}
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
              {/* Buffer indicator */}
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

            {/* Fullscreen button */}
            <button
              onClick={toggleFullscreen}
              className="text-white hover:text-blue-400 transition-colors p-1 rounded-full hover:bg-white hover:bg-opacity-10"
            >
              {isFullscreen ? <MdFullscreenExit className="w-6 h-6" /> : <MdFullscreen className="w-6 h-6" />}
            </button>
          </div>

          {/* Video info */}
          <div className="mt-3 text-white text-sm">
            <div className="font-medium text-white">{video.keyOriginal?.split('/').pop()}</div>
            <div className="text-gray-300 mt-1 flex items-center gap-2">
              <span className="bg-blue-600 bg-opacity-70 px-2 py-0.5 rounded-full text-xs font-medium">
                {currentIndex + 1} of {videos.length}
              </span>
              {video.fileSize && (
                <span className="text-xs">
                  {(video.fileSize / (1024 * 1024)).toFixed(1)}MB
                </span>
              )}
              {video.width && video.height && (
                <span className="text-xs">
                  {video.width}×{video.height}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}