'use client'
import { useState, useEffect } from 'react'
import { HiPhotograph } from 'react-icons/hi'
import { AiOutlineLoading3Quarters } from 'react-icons/ai'

interface PhotoViewerProps {
  media: any // Changed from 'photo' to 'media' to match MediaViewer
}

export default function PhotoViewer({
  media
}: PhotoViewerProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)

  // Helper function to get image URL - prioritize smaller sizes for faster loading
  const getImageUrl = (photoItem: any, size: string = 'lg') => {
    if (photoItem?.urls?.[size]) {
      return photoItem.urls[size]
    }
    // Fallback hierarchy: lg -> md -> sm -> original
    if (size === 'lg' && photoItem?.urls?.md) return photoItem.urls.md
    if ((size === 'lg' || size === 'md') && photoItem?.urls?.sm) return photoItem.urls.sm
    if (photoItem?.urls?.original) {
      return photoItem.urls.original
    }
    if (photoItem?.key) {
      return `/api/photos/url?key=${encodeURIComponent(photoItem.key)}&size=${size}`
    }
    return ''
  }

  const handleImageLoad = () => {
    setIsLoading(false)
    setHasError(false)
  }

  const handleImageError = () => {
    setIsLoading(false)
    setHasError(true)
  }

  // Reset loading state when photo changes
  useEffect(() => {
    setIsLoading(true)
    setHasError(false)
  }, [media?.id])

  return (
    <div className="w-full h-full flex items-center justify-center relative min-h-0 overflow-hidden">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 z-10">
          <AiOutlineLoading3Quarters className="text-white text-4xl animate-spin" />
        </div>
      )}

      {hasError ? (
        <div className="flex flex-col items-center justify-center text-white">
          <HiPhotograph className="w-16 h-16 text-gray-600 mb-4" />
          <p className="text-lg">Failed to load image</p>
          <p className="text-sm text-gray-400">The image could not be displayed</p>
        </div>
      ) : (
        <img
          src={getImageUrl(media, 'original')} // Use original size for main view to show full resolution
          alt={media?.keyOriginal || 'Photo'}
          className="w-full h-full object-contain"
          onLoad={handleImageLoad}
          onError={handleImageError}
          style={{ 
            opacity: isLoading ? 0 : 1,
            transition: 'opacity 0.3s ease-in-out'
          }}
        />
      )}

    </div>
  )
}
