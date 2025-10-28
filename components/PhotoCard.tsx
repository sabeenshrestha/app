'use client'
import { HiLocationMarker, HiPlay, HiClock, HiDocumentDownload } from 'react-icons/hi'
import { MdHd } from 'react-icons/md'
import { FaPlay } from 'react-icons/fa'
import { AiOutlineLoading3Quarters } from 'react-icons/ai'
import { useEffect, useRef, useState } from 'react'

export default function PhotoCard({ photo, selected, setSelected, onVideoClick, isSelecting }:{ 
  photo:any; 
  selected:Set<number>; 
  setSelected:(s:Set<number>)=>void;
  onVideoClick?: (photo: any) => void;
  isSelecting?: boolean;
}){
  const isSel = selected.has(photo.id)
  const isVideo = photo.type === 'video'
  const videoRef = useRef<HTMLVideoElement>(null)
  const [imageError, setImageError] = useState(false)
  const [mouseDownTime, setMouseDownTime] = useState(0)
  const [mouseDownPos, setMouseDownPos] = useState({ x: 0, y: 0 })
  const [isVisible, setIsVisible] = useState(false)
  const [videoLoaded, setVideoLoaded] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  
  // Intersection Observer for lazy loading
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
        }
      },
      { threshold: 0.1 }
    )
    
    if (cardRef.current) {
      observer.observe(cardRef.current)
    }
    
    return () => {
      if (cardRef.current) {
        observer.unobserve(cardRef.current)
      }
    }
  }, [])

  // Handle video thumbnail loading
  useEffect(() => {
    if (isVisible && isVideo && videoRef.current && !videoLoaded) {
      const video = videoRef.current
      
      const handleLoadedMetadata = () => {
        // Seek to 1 second to get a good thumbnail frame
        video.currentTime = Math.min(1, video.duration * 0.1)
      }
      
      const handleSeeked = () => {
        setVideoLoaded(true)
      }
      
      const handleError = () => {
        setImageError(true)
      }
      
      video.addEventListener('loadedmetadata', handleLoadedMetadata)
      video.addEventListener('seeked', handleSeeked)
      video.addEventListener('error', handleError)
      
      return () => {
        video.removeEventListener('loadedmetadata', handleLoadedMetadata)
        video.removeEventListener('seeked', handleSeeked)
        video.removeEventListener('error', handleError)
      }
    }
  }, [isVisible, isVideo, videoLoaded])
  
  const toggle = () => {
    const next = new Set(selected)
    if (isSel) next.delete(photo.id); else next.add(photo.id)
    setSelected(next)
  }

  const handleVideoClick = (e: React.MouseEvent) => {
    // Calculate if this was a drag or a click
    const timeDiff = Date.now() - mouseDownTime
    const distanceMoved = Math.sqrt(
      Math.pow(e.clientX - mouseDownPos.x, 2) + Math.pow(e.clientY - mouseDownPos.y, 2)
    )
    
    // If it was a short click (< 200ms) and didn't move much (< 5px), treat as click
    const isClick = timeDiff < 200 && distanceMoved < 5
    
    if (!isClick) {
      e.preventDefault()
      e.stopPropagation()
      return
    }
    
    e.preventDefault()
    e.stopPropagation()
    console.log('Media clicked:', photo) // Debug log - renamed for both photos and videos
    console.log('onVideoClick function:', onVideoClick) // Debug: check if function exists
    if (onVideoClick) {
      console.log('Calling onVideoClick with photo:', photo) // Debug: confirm function call
      onVideoClick(photo) // This now handles both photos and videos
    } else {
      console.error('onVideoClick function is missing!') // Debug: error if missing
    }
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    setMouseDownTime(Date.now())
    setMouseDownPos({ x: e.clientX, y: e.clientY })
  }

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return ''
    const kb = bytes / 1024
    if (kb < 1024) return `${kb.toFixed(0)}KB`
    const mb = kb / 1024
    return `${mb.toFixed(1)}MB`
  }

  const formatDuration = (seconds?: number) => {
    if (!seconds) return ''
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <div ref={cardRef} className="relative group bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-lg transition-shadow duration-200 w-full">
      {isVideo ? (
        <div className="relative cursor-pointer aspect-video w-full" onClick={handleVideoClick} onMouseDown={handleMouseDown}>
                    {isVisible ? (
            imageError ? (
              <div className="w-full h-48 bg-gray-100 rounded-lg flex items-center justify-center">
                <FaPlay className="text-4xl text-gray-400" />
              </div>
            ) : (
              <div className="relative w-full h-48">
                {/* Use thumbnail image instead of video preview to avoid downloading video data */}
                <img
                  className="w-full h-48 object-cover rounded-lg"
                  src={photo.urls.thumb || photo.urls.preview || ''}
                  alt="Video thumbnail"
                  onLoad={() => setVideoLoaded(true)}
                  onError={() => setImageError(true)}
                  style={{ opacity: videoLoaded ? 1 : 0 }}
                />
                {!videoLoaded && (
                  <div className="absolute inset-0 bg-gray-100 rounded-lg flex items-center justify-center">
                    <AiOutlineLoading3Quarters className="text-3xl text-gray-500 animate-spin" />
                  </div>
                )}
                {/* Play button overlay to indicate it's a video */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="bg-black/50 rounded-full p-3">
                    <FaPlay className="text-white text-xl ml-1" />
                  </div>
                </div>
              </div>
            )
          ) : (
            <div className="w-full h-48 bg-gray-100 rounded-lg flex items-center justify-center">
              <FaPlay className="text-4xl text-gray-400" />
            </div>
          )}
          
          {/* Video info overlays - no play button */}
          <div className="absolute top-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded-md flex items-center gap-1">
            <HiPlay className="w-3 h-3" />
            {photo.fileSize && formatFileSize(photo.fileSize)}
            {photo.duration && (
              <>
                <HiClock className="w-3 h-3 ml-1" />
                {formatDuration(photo.duration)}
              </>
            )}
          </div>
          {(photo.width && photo.height) && (
            <div className="absolute top-2 right-12 bg-black/70 text-white text-xs px-2 py-1 rounded-md flex items-center gap-1">
              <MdHd className="w-3 h-3" />
              {photo.width}×{photo.height}
            </div>
          )}
        </div>
      ) : (
        <div className="aspect-square w-full cursor-pointer" onClick={handleVideoClick} onMouseDown={handleMouseDown}>
          <img
            src={photo.urls?.thumb || photo.urls?.sm}
            srcSet={photo.urls?.thumb ? `${photo.urls.thumb} 320w` : (photo.urls ? `${photo.urls.thumb} 256w, ${photo.urls.sm} 720w` : '')}
            sizes="320px"
            alt=""
            className="w-full h-full object-cover"
          />
        </div>
      )}
      
      <button 
        onClick={toggle} 
        className={`absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center text-xs transition-all ${
          isSel 
            ? 'bg-blue-500 text-white shadow-lg scale-110' 
            : 'bg-white/90 text-gray-600 hover:bg-white hover:scale-105'
        }`}
      >
        {isSel ? '✓' : '○'}
      </button>
      
      {(photo.lat && photo.lng) && (
        <div className="absolute bottom-2 left-2 text-xs bg-white/90 rounded-md px-2 py-1 flex items-center gap-1">
          <HiLocationMarker className="w-3 h-3 text-red-500" />
          {photo.lat.toFixed(3)}, {photo.lng.toFixed(3)}
        </div>
      )}
      
      {photo.tags?.length > 0 && (
        <div className="absolute bottom-2 right-2 flex gap-1 flex-wrap justify-end">
          {photo.tags.map((t:any) => (
            <span key={t.id} className="text-[10px] bg-blue-100 text-blue-700 rounded-full px-2 py-0.5 font-medium">
              #{t.name}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
