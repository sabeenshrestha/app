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

      {/* Photo metadata overlay */}
      {(media?.tags?.length > 0 || (media?.lat && media?.lng)) && (
        <div className="absolute bottom-4 left-4 right-4 bg-black/70 backdrop-blur-sm rounded-lg p-4 text-white">
          <div className="mb-2">
            <h3 className="font-medium text-lg mb-1">
              {media?.keyOriginal?.split('/').pop() || `Photo ${media?.id}`}
            </h3>
            <p className="text-gray-300 text-sm">
              {media?.width && media?.height && `${media.width} × ${media.height}`}
              {media?.fileSize && ` • ${formatFileSize(media.fileSize)}`}
            </p>
          </div>
          
          {media?.tags?.length > 0 && (
            <div className="mb-2">
              <span className="text-gray-300 text-sm mr-2">Tags:</span>
              <div className="flex gap-1 flex-wrap">
                {media.tags.map((tag: any) => (
                  <span key={tag.id} className="text-xs bg-blue-500/20 text-blue-300 rounded-full px-2 py-1 font-medium border border-blue-500/30">
                    #{tag.name}
                  </span>
                ))}
              </div>
            </div>
          )}
          
          {media?.lat && media?.lng && (
            <div>
              <span className="text-gray-300 text-sm mr-2">Location:</span>
              <span className="text-white text-sm">
                {media.lat.toFixed(6)}, {media.lng.toFixed(6)}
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