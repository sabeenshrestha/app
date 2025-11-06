'use client'
import { useState, useEffect, useRef, useCallback } from 'react'
import { HiPlay, HiPause, HiVolumeUp, HiVolumeOff, HiVideoCamera } from 'react-icons/hi'
import { MdFullscreen, MdFullscreenExit, MdCast } from 'react-icons/md'
import { AiOutlineLoading3Quarters } from 'react-icons/ai'
import { FaFacebookF, FaInstagram } from 'react-icons/fa'

interface VideoViewerProps {
  video: any
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious: boolean
  hasNext: boolean
}

export default function VideoViewer({
  video,
  onPrevious,
  onNext,
  hasPrevious,
  hasNext
}: VideoViewerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isMobileViewport, setIsMobileViewport] = useState(false)
  // Build-time injected env var (client-safe)
  const PREFER_CLOUDFRONT = (process.env.NEXT_PUBLIC_VIDEO_PLAYBACK_VIA_CLOUDFRONT || '').toString() as '1' | '0' | ''
  const PUBLIC_CDN = (process.env.NEXT_PUBLIC_CLOUDFRONT_URL || '').toString()
  
  // Video player state
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [hasCastDevices, setHasCastDevices] = useState(false)

  useEffect(() => {
    const updateViewport = () => setIsMobileViewport(window.innerWidth < 768)
    updateViewport()
    window.addEventListener('resize', updateViewport)
    return () => window.removeEventListener('resize', updateViewport)
  }, [])

  // Mobile-only: detect cast devices subtly; show cast button only when available
  useEffect(() => {
    if (!isMobileViewport) return
    let mounted = true
    const check = async () => {
      try {
        const opt = (window as any)?.MobileVideoOptimizer
        if (opt?.detectCastDevices) {
          const has = await opt.detectCastDevices()
          if (mounted) setHasCastDevices(!!has)
        } else {
          if (mounted) setHasCastDevices(false)
        }
      } catch {
        if (mounted) setHasCastDevices(false)
      }
    }
    check()
    const id = window.setInterval(check, 10000)
    return () => { mounted = false; window.clearInterval(id) }
  }, [isMobileViewport])

  // Current video src with fallback logic (CDN -> stream)
  const [srcUrl, setSrcUrl] = useState<string>('')
  const triedStreamFallbackRef = useRef(false)

  const computeInitialUrl = useCallback((videoItem: any) => {
    // If toggle is explicitly set, choose one source without fallback
    if (PREFER_CLOUDFRONT === '1') {
      // Prefer API-provided original; otherwise build from CDN + key
      if (videoItem?.urls?.original) return videoItem.urls.original
      const key = videoItem?.keyOriginal || videoItem?.key
      if (PUBLIC_CDN && key) return `${PUBLIC_CDN.replace(/\/$/, '')}/${key}`
      return ''
    }
    if (PREFER_CLOUDFRONT === '0') {
      if (videoItem?.urls?.stream) return videoItem.urls.stream
      const key = videoItem?.keyOriginal || videoItem?.key
      return key ? `/api/videos/stream?key=${encodeURIComponent(key)}` : ''
    }
    // Default behavior: try CDN then fallback to stream
    if (videoItem?.urls?.original) return videoItem.urls.original
    if (videoItem?.urls?.stream) return videoItem.urls.stream
    const key = videoItem?.keyOriginal || videoItem?.key
    // Try building a CDN URL first if available
    if (PUBLIC_CDN && key) return `${PUBLIC_CDN.replace(/\/$/, '')}/${key}`
    if (key) return `/api/videos/stream?key=${encodeURIComponent(key)}`
    return ''
  }, [PREFER_CLOUDFRONT, PUBLIC_CDN])

  useEffect(() => {
    triedStreamFallbackRef.current = false
    const initial = computeInitialUrl(video)
    setSrcUrl(initial)
  }, [video?.id, computeInitialUrl])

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

    const nextMuted = !isMuted
    videoRef.current.muted = nextMuted
    setIsMuted(nextMuted)
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoRef.current) return
    
    const newTime = parseFloat(e.target.value)
    videoRef.current.currentTime = newTime
    setCurrentTime(newTime)
  }

  const handleCast = async () => {
    if (typeof window === 'undefined' || !videoRef.current) return

    const videoEl = videoRef.current
    const optimizer = (window as any).MobileVideoOptimizer

    // 1. Try custom mobile optimizer integration
    if (optimizer?.handleCastRequest) {
      try {
        await optimizer.handleCastRequest(videoEl)
        return
      } catch (error) {
        console.error('Cast request (MobileVideoOptimizer) failed:', error)
      }
    }

    // 2. Try Web Share API as a lightweight fallback (lets user choose target apps)
    const shareUrlCandidate = videoEl.currentSrc || srcUrl
    if (navigator.share && shareUrlCandidate && /^https?:\/\//i.test(shareUrlCandidate)) {
      try {
        await navigator.share({
          title: 'Video',
          text: 'Casting this video via system share',
          url: shareUrlCandidate
        })
        return
      } catch (e) {
        // Ignore cancellation and continue to other fallbacks
      }
    }

    // 3. Attempt Presentation API (very limited support; safe to wrap)
    try {
      const presentation = (videoEl as any).requestPresentation?.()
      if (presentation) return
    } catch (e) {
      // Silently ignore
    }

    // 4. Final fallback: open the video URL in a new tab
    const fallbackSrc = videoEl.currentSrc || videoEl.src || videoEl.getAttribute('src') || srcUrl
    if (fallbackSrc) {
      window.open(fallbackSrc, '_blank', 'noopener,noreferrer')
    }
  }

  const toggleFullscreen = () => {
    if (!videoRef.current) return

    if (!isFullscreen) {
      if (videoRef.current.requestFullscreen) {
        videoRef.current.requestFullscreen()
        setIsFullscreen(true)
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen()
        setIsFullscreen(false)
      }
    }
  }
  
  // Best-effort: produce a shareable public URL when available
  const getPublicVideoUrl = useCallback(() => {
    const original = video?.urls?.original
    const key = video?.keyOriginal || video?.key
    if (original && /^https?:\/\//i.test(original)) return original
    if (PUBLIC_CDN && key) return `${PUBLIC_CDN.replace(/\/$/, '')}/${key}`
    // Fall back to current src if it looks public
    if (srcUrl && /^https?:\/\//i.test(srcUrl)) return srcUrl
    return ''
  }, [video?.urls?.original, video?.keyOriginal, video?.key, PUBLIC_CDN, srcUrl])

  const handleShareFacebook = useCallback(() => {
    const url = getPublicVideoUrl()
    if (!url) {
      // Basic fallback: open current location
      const pageUrl = typeof window !== 'undefined' ? window.location.href : ''
      if (!pageUrl) return
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`, '_blank', 'noopener,noreferrer')
      return
    }
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,'_blank','noopener,noreferrer')
  }, [getPublicVideoUrl])

  const handleShareInstagram = useCallback(async () => {
    const url = getPublicVideoUrl() || (typeof window !== 'undefined' ? window.location.href : '')
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Check out this video',
          text: 'Sharing from Photo App',
          url
        })
        return
      } catch (e) {
        // User cancelled or not available; fall through
      }
    }
    // Fallback: open Instagram website; user can proceed manually
    window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer')
  }, [getPublicVideoUrl])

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
    setIsMuted(false)
    
    // Pause previous video if it exists
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.currentTime = 0
      videoRef.current.muted = false
    }
  }, [video?.id])

  return (
    <div className="flex-1 flex flex-col bg-black">
      {/* Video display area */}
  <div className="flex-1 flex items-center justify-center relative min-h-0 overflow-hidden">
        {hasError ? (
          <div className="flex flex-col items-center justify-center text-white">
            <HiVideoCamera className="w-16 h-16 text-gray-600 mb-4" />
            <p className="text-lg">Failed to load video</p>
            <p className="text-sm text-gray-400">The video could not be played</p>
            <div className="mt-4 flex gap-3">
              <button 
                onClick={() => {
                  setHasError(false)
                  if (videoRef.current) {
                    videoRef.current.load()
                  }
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
              >
                Retry
              </button>
              {(() => {
                const key = video?.keyOriginal || video?.key
                const streamUrl = video?.urls?.stream || (key ? `/api/videos/stream?key=${encodeURIComponent(key)}` : '')
                const showStreamButton = !!streamUrl && PREFER_CLOUDFRONT === '1'
                return showStreamButton ? (
                  <button
                    onClick={() => {
                      triedStreamFallbackRef.current = true
                      setSrcUrl(streamUrl)
                      setHasError(false)
                    }}
                    className="px-4 py-2 bg-gray-700 text-white rounded hover:bg-gray-600 transition-colors"
                  >
                    Play via server stream
                  </button>
                ) : null
              })()}
            </div>
          </div>
        ) : (
          <>
            {!srcUrl ? (
              <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                <AiOutlineLoading3Quarters className="text-white text-4xl animate-spin" />
              </div>
            ) : null}
            <video
              ref={videoRef}
              src={srcUrl}
              className="block max-w-full object-contain"
              style={{ objectFit: 'contain', maxHeight: 'calc(100vh - 220px)', width: 'auto', height: 'auto' }}
              preload="metadata"
              crossOrigin="anonymous"
              playsInline
              controls
              autoPlay
              muted={isMuted}
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onLoadStart={() => setIsLoading(true)}
              onCanPlay={async () => {
                setIsLoading(false)
                if (videoRef.current) {
                  try {
                    await videoRef.current.play()
                    setIsPlaying(true)
                    setIsMuted(videoRef.current.muted)
                  } catch (error) {
                    // Autoplay may still be blocked; user can press play manually
                  }
                }
              }}
              onPlay={() => {
                setIsPlaying(true)
                setIsMuted(videoRef.current?.muted ?? false)
              }}
              onPause={() => setIsPlaying(false)}
              onError={(e) => {
                // Respect env toggle: no fallback when explicitly set
                if (PREFER_CLOUDFRONT === '1' || PREFER_CLOUDFRONT === '0') {
                  console.error('Video error (no-fallback mode) for src:', srcUrl, e)
                  setHasError(true)
                  return
                }
                // Default: try stream fallback once if original fails
                const original = video?.urls?.original
                const stream = video?.urls?.stream
                const isCurrentlyOriginal = srcUrl === original && !!original
                if (isCurrentlyOriginal && stream && !triedStreamFallbackRef.current) {
                  triedStreamFallbackRef.current = true
                  setSrcUrl(stream)
                  setHasError(false)
                  return
                }
                console.error('Video error for src:', srcUrl, e)
                setHasError(true)
              }}
              poster={video.urls?.thumb}
            />

            {/* Mobile: tap anywhere to toggle play/pause (no bottom play button) */}
            <button
              type="button"
              onClick={togglePlay}
              className="absolute inset-0 md:hidden bg-transparent z-0"
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
            />

            {/* (Toolbar moved below to appear above play overlay) */}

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

            {/* Mobile: vertical toolbar over the video (top-right) ABOVE play overlay */}
            <div className="absolute top-2 right-2 md:hidden z-50 flex flex-col items-center gap-3 pointer-events-auto">
              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-3 rounded-full bg-black/60 text-white hover:bg-black/70 shadow-md transition"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              >
                {isFullscreen ? <MdFullscreenExit className="w-5 h-5" /> : <MdFullscreen className="w-5 h-5" />}
              </button>
              {hasCastDevices && (
                <button
                  type="button"
                  onClick={handleCast}
                  className="p-3 rounded-full bg-black/60 text-white hover:bg-black/70 shadow-md transition"
                  aria-label="Cast to device"
                >
                  <MdCast className="w-5 h-5" />
                </button>
              )}
              <button
                type="button"
                onClick={toggleMute}
                className="p-3 rounded-full bg-black/60 text-white hover:bg-black/70 shadow-md transition"
                aria-label={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? <HiVolumeOff className="w-5 h-5" /> : <HiVolumeUp className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={handleShareFacebook}
                className="p-3 rounded-full bg-black/60 text-white hover:bg-black/70 shadow-md transition"
                aria-label="Share to Facebook"
              >
                <FaFacebookF className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleShareInstagram}
                className="p-3 rounded-full bg-black/60 text-white hover:bg-black/70 shadow-md transition"
                aria-label="Share to Instagram"
              >
                <FaInstagram className="w-5 h-5" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Video controls */}
      {!hasError && (
        <div className="p-4 bg-gray-900 border-t border-gray-800">
          <div className="flex items-center gap-4 flex-wrap md:flex-nowrap">
            {/* Play/Pause */}
            <button
              onClick={togglePlay}
              className="hidden md:flex items-center justify-center w-14 h-14 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all"
            >
              {isPlaying ? <HiPause className="w-7 h-7" /> : <HiPlay className="w-7 h-7 ml-1" />}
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
              className="hidden md:inline-flex text-white hover:text-blue-400 transition-colors"
            >
              {isMuted ? <HiVolumeOff className="w-5 h-5" /> : <HiVolumeUp className="w-5 h-5" />}
            </button>

            {/* Fullscreen */}
            <button
              onClick={toggleFullscreen}
              className="hidden md:inline-flex text-white hover:text-blue-400 transition-colors"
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
