'use client'
import { useState, useRef, useEffect, memo } from 'react'
import { MdMovie } from 'react-icons/md'
import { HiPhotograph } from 'react-icons/hi'

interface LazyThumbnailProps {
  item: any
  className?: string
}

function LazyThumbnail({ item, className = "w-full h-full object-cover" }: LazyThumbnailProps) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [isInView, setIsInView] = useState(false)
  const [hasError, setHasError] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Reset states when item changes
  useEffect(() => {
    setIsLoaded(false)
    setHasError(false)
  }, [item?.id])

  // Intersection Observer for lazy loading
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true)
          observer.disconnect()
        }
      },
      { threshold: 0.1, rootMargin: '50px' }
    )

    if (containerRef.current) {
      observer.observe(containerRef.current)
    }

    return () => observer.disconnect()
  }, [])

  // Use the smallest available thumbnail for memory efficiency
  const getThumbnailUrl = (mediaItem: any) => {
    if (!mediaItem?.urls) {
      return ''
    }
    
    if (mediaItem.type === 'video') {
      // For videos, try thumb first, then preview, then return empty string
      const url = mediaItem.urls.thumb || mediaItem.urls.preview || ''
      return url
    } else {
      // For photos, use thumb (smallest) for list view to save memory
      const url = mediaItem.urls.thumb || mediaItem.urls.sm || ''
      return url
    }
  }

  const handleImageLoad = () => {
    setIsLoaded(true)
    setHasError(false)
  }

  const handleImageError = () => {
    setHasError(true)
    setIsLoaded(false)
  }

  return (
    <div ref={containerRef} className="relative w-full h-full bg-gray-200 rounded-lg overflow-hidden">
      {isInView ? (
        <>
          {getThumbnailUrl(item) && !hasError ? (
            <img
              ref={imgRef}
              src={getThumbnailUrl(item)}
              alt=""
              className={className}
              loading="lazy"
              onLoad={handleImageLoad}
              onError={handleImageError}
              style={{ opacity: isLoaded ? 1 : 0, transition: 'opacity 0.2s' }}
            />
          ) : (
            // Error fallback or no thumbnail available
            <div className="w-full h-full bg-gray-300 flex items-center justify-center">
              {item.type === 'video' ? (
                <div className="flex flex-col items-center">
                  <MdMovie className="w-8 h-8 text-gray-600" />
                  <span className="text-xs text-gray-500 mt-1">No Thumbnail</span>
                </div>
              ) : (
                <HiPhotograph className="w-6 h-6 text-gray-500" />
              )}
            </div>
          )}

          {/* Video overlay icon - only show if image loaded successfully */}
          {item.type === 'video' && isLoaded && getThumbnailUrl(item) && (
            <div className="absolute inset-0 bg-black bg-opacity-20 flex items-center justify-center">
              <MdMovie className="w-4 h-4 text-white" />
            </div>
          )}
          
          {/* Loading placeholder - only show if we have a URL to load */}
          {!isLoaded && !hasError && getThumbnailUrl(item) && (
            <div className="absolute inset-0 bg-gray-100 animate-pulse" />
          )}
        </>
      ) : (
        // Not in view placeholder
        <div className="w-full h-full bg-gray-200 animate-pulse" />
      )}
    </div>
  )
}

// Memoize the component to prevent unnecessary re-renders
export default memo(LazyThumbnail, (prevProps, nextProps) => {
  // Return false when props change (should re-render)
  // Return true when props are the same (should not re-render)
  return prevProps.item?.id === nextProps.item?.id && 
         prevProps.className === nextProps.className
})