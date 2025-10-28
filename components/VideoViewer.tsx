'use client'
import { useState, useEffect, useRef, useCallback } from 'react'
import { HiChevronLeft, HiChevronRight, HiPlay, HiPause, HiVolumeUp, HiVolumeOff, HiVideoCamera } from 'react-icons/hi'
import { MdFullscreen, MdFullscreenExit } from 'react-icons/md'
import { AiOutlineLoading3Quarters } from 'react-icons/ai'

interface VideoViewerProps {
  video: any
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious: boolean
  hasNext: boolean
  currentIndex: number
  totalCount: number
}

export default function VideoViewer({
  video,
  onPrevious,
  onNext,
  hasPrevious,
  hasNext,
  currentIndex,
  totalCount
}: VideoViewerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  
  // Video player state
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [hasError, setHasError] = useState(false)

  // Helper function to get streaming URL
  const getStreamingUrl = (videoItem: any) => {
    console.log('VideoViewer getStreamingUrl called with:', {
      videoItem_id: videoItem?.id,
      videoItem_key: videoItem?.key,
      videoItem_urls: videoItem?.urls,
      videoItem_type: videoItem?.type
    })
    
    if (videoItem?.key) {
      const url = `/api/videos/simple?key=${encodeURIComponent(videoItem.key)}`
      console.log('Using streaming URL:', url)
      return url
    }
    if (videoItem?.urls?.original) {
      console.log('Using original URL:', videoItem.urls.original)
      return videoItem.urls.original
    }
    console.log('No URL found for video item')
    return ''
  }

  // Video event handlers
  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime)
    }
  }

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration)
    }
  }

  const togglePlay = () => {
    if (!videoRef.current) return
    
    if (isPlaying) {
      videoRef.current.pause()
    } else {
      videoRef.current.play()
    }
  }

  const toggleMute = () => {
    if (!videoRef.current) return
    
    videoRef.current.muted = !videoRef.current.muted
    setIsMuted(videoRef.current.muted)
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoRef.current) return
    
    const newTime = parseFloat(e.target.value)
    videoRef.current.currentTime = newTime
    setCurrentTime(newTime)
  }

  const toggleFullscreen = () => {
    if (!videoRef.current) return

    if (!isFullscreen) {
      if (videoRef.current.requestFullscreen) {
        videoRef.current.requestFullscreen()
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen()
      }
    }
  }

  // Format time helper
  const formatTime = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'Space':
          e.preventDefault()
          togglePlay()
          break
        case 'ArrowLeft':
          if (hasPrevious && onPrevious) {
            onPrevious()
          }
          break
        case 'ArrowRight':
          if (hasNext && onNext) {
            onNext()
          }
          break
        case 'KeyM':
          toggleMute()
          break
        case 'KeyF':
          toggleFullscreen()
          break
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isPlaying, hasPrevious, hasNext, onPrevious, onNext])

  // Fullscreen event listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  // Reset state when video changes
  useEffect(() => {
    setIsPlaying(false)
    setCurrentTime(0)
    setDuration(0)
    setIsLoading(false)
    setHasError(false)
    
    // Pause previous video if it exists
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.currentTime = 0
    }
  }, [video?.id])

  return (
    <div className="flex-1 flex flex-col bg-black">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-black border-b border-gray-800">
        <div className="flex items-center gap-3">
          <HiVideoCamera className="w-6 h-6 text-red-400" />
          <div>
            <h2 className="text-white font-semibold">
              {video?.keyOriginal || `Video ${video?.id}`}
            </h2>
            <p className="text-gray-400 text-sm">
              {video?.width && video?.height && `${video.width} × ${video.height}`}
              {video?.duration && ` • ${formatTime(video.duration)}`}
              {video?.fileSize && ` • ${formatFileSize(video.fileSize)}`}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <span className="text-gray-400 text-sm">
            {currentIndex + 1} of {totalCount}
          </span>
          <button
            onClick={onPrevious}
            disabled={!hasPrevious}
            className="p-2 rounded-full hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <HiChevronLeft className="w-5 h-5 text-white" />
          </button>
          <button
            onClick={onNext}
            disabled={!hasNext}
            className="p-2 rounded-full hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <HiChevronRight className="w-5 h-5 text-white" />
          </button>
        </div>
      </div>

      {/* Video display area */}
      <div className="flex-1 flex items-center justify-center relative">
        {hasError ? (
          <div className="flex flex-col items-center justify-center text-white">
            <HiVideoCamera className="w-16 h-16 text-gray-600 mb-4" />
            <p className="text-lg">Failed to load video</p>
            <p className="text-sm text-gray-400">The video could not be played</p>
            <button 
              onClick={() => {
                setHasError(false)
                if (videoRef.current) {
                  videoRef.current.load()
                }
              }}
              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              src={getStreamingUrl(video)}
              className="max-w-full max-h-full"
              preload="metadata"
              crossOrigin="anonymous"
              playsInline
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onLoadStart={() => setIsLoading(true)}
              onCanPlay={() => setIsLoading(false)}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onError={() => setHasError(true)}
              poster={video.urls?.thumb}
            />

            {/* Video loading overlay */}
            {isLoading && (
              <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                <AiOutlineLoading3Quarters className="text-white text-4xl animate-spin" />
              </div>
            )}

            {/* Play button overlay */}
            {!isPlaying && !isLoading && !hasError && (
              <button
                onClick={togglePlay}
                className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-30 hover:bg-opacity-50 transition-all"
              >
                <div className="w-20 h-20 rounded-full bg-white bg-opacity-90 flex items-center justify-center hover:bg-opacity-100 transition-all">
                  <HiPlay className="w-8 h-8 text-black ml-1" />
                </div>
              </button>
            )}

            {/* Navigation arrows overlay */}
            {hasPrevious && (
              <button
                onClick={onPrevious}
                className="absolute left-4 top-1/2 transform -translate-y-1/2 p-3 rounded-full bg-black bg-opacity-50 hover:bg-opacity-75 transition-all"
              >
                <HiChevronLeft className="w-8 h-8 text-white" />
              </button>
            )}

            {hasNext && (
              <button
                onClick={onNext}
                className="absolute right-4 top-1/2 transform -translate-y-1/2 p-3 rounded-full bg-black bg-opacity-50 hover:bg-opacity-75 transition-all"
              >
                <HiChevronRight className="w-8 h-8 text-white" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Video controls */}
      {!hasError && (
        <div className="p-4 bg-gray-900 border-t border-gray-800">
          <div className="flex items-center gap-4">
            {/* Play/Pause */}
            <button
              onClick={togglePlay}
              className="text-white hover:text-blue-400 transition-colors"
            >
              {isPlaying ? <HiPause className="w-6 h-6" /> : <HiPlay className="w-6 h-6" />}
            </button>

            {/* Progress bar */}
            <div className="flex-1 flex items-center gap-3">
              <span className="text-white text-sm">{formatTime(currentTime)}</span>
              <input
                type="range"
                min="0"
                max={duration || 0}
                value={currentTime}
                onChange={handleSeek}
                className="flex-1 h-2 bg-gray-600 rounded-full appearance-none cursor-pointer"
              />
              <span className="text-gray-300 text-sm">{formatTime(duration)}</span>
            </div>

            {/* Volume */}
            <button
              onClick={toggleMute}
              className="text-white hover:text-blue-400 transition-colors"
            >
              {isMuted ? <HiVolumeOff className="w-5 h-5" /> : <HiVolumeUp className="w-5 h-5" />}
            </button>

            {/* Fullscreen */}
            <button
              onClick={toggleFullscreen}
              className="text-white hover:text-blue-400 transition-colors"
            >
              {isFullscreen ? <MdFullscreenExit className="w-6 h-6" /> : <MdFullscreen className="w-6 h-6" />}
            </button>
          </div>
        </div>
      )}

      {/* Video metadata */}
      {(video?.tags?.length > 0 || (video?.lat && video?.lng)) && (
        <div className="p-4 bg-gray-900 border-t border-gray-800">
          {video?.tags?.length > 0 && (
            <div className="mb-2">
              <span className="text-gray-400 text-sm mr-2">Tags:</span>
              <div className="flex gap-1 flex-wrap">
                {video.tags.map((tag: any) => (
                  <span key={tag.id} className="text-xs bg-blue-100 text-blue-700 rounded-full px-2 py-1 font-medium">
                    #{tag.name}
                  </span>
                ))}
              </div>
            </div>
          )}
          
          {video?.lat && video?.lng && (
            <div>
              <span className="text-gray-400 text-sm mr-2">Location:</span>
              <span className="text-white text-sm">
                {video.lat.toFixed(6)}, {video.lng.toFixed(6)}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// Helper function to format file size
function formatFileSize(bytes: number): string {
  if (!bytes) return ''
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(0)}KB`
  const mb = kb / 1024
  return `${mb.toFixed(1)}MB`
}