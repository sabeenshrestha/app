'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { HiX, HiChevronLeft, HiChevronRight } from 'react-icons/hi'
import PhotoViewer from './PhotoViewer'
import VideoViewer from './VideoViewer'
import LazyThumbnail from './LazyThumbnail'

interface MediaViewerProps {
  currentMedia: any
  isOpen: boolean
  onClose: () => void
  onMediaChange: (media: any) => void
  filterTag?: string
  activeTag?: string
  activeAlbum?: { id: number; name: string } | null
  mediaType: 'all' | 'photos' | 'videos'
}

export default function MediaViewer({
  currentMedia,
  isOpen,
  onClose,
  onMediaChange,
  filterTag,
  activeTag,
  activeAlbum,
  mediaType
}: MediaViewerProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const isManualClickRef = useRef(false) // Track if this is a manual sidebar click
  const lastLoadedForMediaRef = useRef<string | null>(null) // Track which media we last loaded data for
  
  // Media viewer's own media state - load in chunks for better performance
  const [allMedia, setAllMedia] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [shouldAutoScroll, setShouldAutoScroll] = useState(false)
  const [imageDimensions, setImageDimensions] = useState<Record<string, {width: number, height: number}>>({})
  const [imageRotations, setImageRotations] = useState<Record<string, number>>({}) // Track rotation for each image
  const ITEMS_PER_PAGE = 50
  const videoFiltersApplied = Boolean(filterTag || activeTag || activeAlbum?.id)

  // Load media in chunks for better performance
  const loadMoreMedia = useCallback(async (resetData = false) => {
    if (loading || loadingMore) return

    if (mediaType === 'videos' && !videoFiltersApplied) {
      setAllMedia([])
      setHasMore(false)
      setLoading(false)
      setLoadingMore(false)
      return
    }
    
    const currentOffset = resetData ? 0 : allMedia.length
    const isInitialLoad = resetData || allMedia.length === 0
    
    if (isInitialLoad) {
      setLoading(true)
    } else {
      setLoadingMore(true)
    }
    
    console.log('loadMoreMedia called:', { resetData, currentOffset, mediaType })
    
    let newMedia: any[] = []
    
    try {
      // Load photos if needed
      if (mediaType === 'photos' || mediaType === 'all') {
        const photoParams = new URLSearchParams()
        if (filterTag) photoParams.set('tag', filterTag)
        if (activeTag) photoParams.set('tag', activeTag)
        if (activeAlbum?.id) photoParams.set('album_id', String(activeAlbum.id))
        photoParams.set('limit', String(ITEMS_PER_PAGE))
        photoParams.set('offset', String(currentOffset))

        const photoUrl = '/api/photos?' + photoParams.toString()
        console.log('Fetching photos from:', photoUrl)
        
        const photosResponse = await fetch(photoUrl)
        if (photosResponse.ok) {
          const photos = await photosResponse.json()
          const photosWithType = photos.map((p: any) => ({ ...p, type: 'photo' }))
          newMedia = [...newMedia, ...photosWithType]
          console.log('Loaded photos:', photosWithType.length)
        } else {
          console.error('Failed to fetch photos:', photosResponse.status)
        }
      }

      // Load videos if needed
      if (mediaType === 'videos' || mediaType === 'all') {
        const videoParams = new URLSearchParams()
        if (filterTag) videoParams.set('tag', filterTag)
        if (activeTag) videoParams.set('tag', activeTag)
        // API expects albumId (camelCase)
        if (activeAlbum?.id) videoParams.set('albumId', String(activeAlbum.id))
        videoParams.set('limit', String(ITEMS_PER_PAGE))
        videoParams.set('offset', String(currentOffset))
        videoParams.set('includeStreamUrls', 'true')

        const videoUrl = `/api/videos?${videoParams.toString()}`
        console.log('Fetching videos from:', videoUrl)
        
        const videosResponse = await fetch(videoUrl)
        if (videosResponse.ok) {
          const videos = await videosResponse.json()
          const videosWithType = videos.map((v: any) => ({ ...v, type: 'video' }))
          newMedia = [...newMedia, ...videosWithType]
          console.log('Loaded videos:', videosWithType.length)
        } else {
          console.error('Failed to fetch videos:', videosResponse.status)
        }
      }

      // Sort by taken_at descending (most recent first)
      newMedia.sort((a, b) => new Date(b.taken_at).getTime() - new Date(a.taken_at).getTime())

      console.log('Total new media to add:', newMedia.length)

      if (resetData) {
        setAllMedia(newMedia)
      } else {
        setAllMedia(prev => {
          const updated = [...prev, ...newMedia]
          console.log('Updated total media count:', updated.length)
          return updated
        })
      }
      
      // Update pagination state
      setHasMore(newMedia.length > 0)
      
      console.log('Loaded media chunk:', { 
        newItems: newMedia.length,
        totalLoaded: resetData ? newMedia.length : allMedia.length + newMedia.length,
        hasMore: newMedia.length > 0
      })
    } catch (error) {
      console.error('Error loading media:', error)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [loading, loadingMore, allMedia.length, filterTag, activeTag, activeAlbum?.id, mediaType, videoFiltersApplied])

  // Load initial data ensuring current media is included
  const loadInitialDataWithCurrentMedia = useCallback(async () => {
    if (mediaType === 'videos' && !videoFiltersApplied) {
      setAllMedia([])
      setHasMore(false)
      setLoading(false)
      setShouldAutoScroll(false)
      return
    }

    if (loading || !currentMedia) return
    
    setLoading(true)
    console.log('Loading initial data to include current media:', currentMedia.id)
    
    let allLoadedMedia: any[] = []
    let currentOffset = 0
    let foundCurrentMedia = false
    let attempts = 0
    const maxAttempts = 20 // Increased to load more data if needed
    const chunkSize = 100 // Larger chunks to find the image faster
    
    try {
      // Keep loading chunks until we find the current media or hit max attempts
      while (!foundCurrentMedia && attempts < maxAttempts) {
        console.log(`Loading chunk ${attempts + 1}, offset: ${currentOffset}, chunkSize: ${chunkSize}`)
        
        let newMedia: any[] = []
        
        // Load photos if needed
        if (mediaType === 'photos' || mediaType === 'all') {
          const photoParams = new URLSearchParams()
          if (filterTag) photoParams.set('tag', filterTag)
          if (activeTag) photoParams.set('tag', activeTag)
          if (activeAlbum?.id) photoParams.set('album_id', String(activeAlbum.id))
          photoParams.set('limit', String(chunkSize))
          photoParams.set('offset', String(currentOffset))

          const photoUrl = '/api/photos?' + photoParams.toString()
          
          const photosResponse = await fetch(photoUrl)
          if (photosResponse.ok) {
            const photos = await photosResponse.json()
            const photosWithType = photos.map((p: any) => ({ ...p, type: 'photo' }))
            newMedia = [...newMedia, ...photosWithType]
          }
        }

        // Load videos if needed
        if (mediaType === 'videos' || mediaType === 'all') {
          const videoParams = new URLSearchParams()
          if (filterTag) videoParams.set('tag', filterTag)
          if (activeTag) videoParams.set('tag', activeTag)
          // API expects albumId (camelCase)
          if (activeAlbum?.id) videoParams.set('albumId', String(activeAlbum.id))
          videoParams.set('limit', String(chunkSize))
          videoParams.set('offset', String(currentOffset))
          videoParams.set('includeStreamUrls', 'true')

          const videoUrl = `/api/videos?${videoParams.toString()}`
          
          const videosResponse = await fetch(videoUrl)
          if (videosResponse.ok) {
            const videos = await videosResponse.json()
            const videosWithType = videos.map((v: any) => ({ ...v, type: 'video' }))
            newMedia = [...newMedia, ...videosWithType]
          }
        }

        // Sort by taken_at descending (most recent first)
        newMedia.sort((a, b) => new Date(b.taken_at).getTime() - new Date(a.taken_at).getTime())
        
        allLoadedMedia = [...allLoadedMedia, ...newMedia]
        
        // Check if we found the current media
        foundCurrentMedia = allLoadedMedia.some(media => {
          const matchesById = media.id === currentMedia.id
          const matchesByIdAndType = media.id === currentMedia.id && media.type === currentMedia.type
          return currentMedia.type ? matchesByIdAndType : matchesById
        })
        
        const currentMediaIndex = foundCurrentMedia ? allLoadedMedia.findIndex(media => {
          const matchesById = media.id === currentMedia.id
          const matchesByIdAndType = media.id === currentMedia.id && media.type === currentMedia.type
          return currentMedia.type ? matchesByIdAndType : matchesById
        }) : -1
        
        console.log(`Chunk ${attempts + 1}:`, {
          newItems: newMedia.length,
          totalLoaded: allLoadedMedia.length,
          foundCurrentMedia,
          currentMediaIndex: currentMediaIndex >= 0 ? currentMediaIndex : 'not found'
        })
        
        // If we got less than a full chunk, we've reached the end
        if (newMedia.length < chunkSize) {
          console.log('Reached end of data, stopping search')
          break
        }
        
        currentOffset += chunkSize
        attempts++
      }
      
      setAllMedia(allLoadedMedia)
      setHasMore(allLoadedMedia.length > 0 && attempts < maxAttempts)
      
      console.log('Initial load complete:', {
        totalLoaded: allLoadedMedia.length,
        foundCurrentMedia,
        attempts,
        chunkSize
      })
      
      // If we found the current media and should auto-scroll, trigger it after a delay
      if (foundCurrentMedia && shouldAutoScroll) {
        setTimeout(() => {
          console.log('Triggering auto-scroll after data load completion')
          // Wait for next frame to ensure DOM is rendered
          requestAnimationFrame(() => {
            scrollToCurrentMedia()
            setShouldAutoScroll(false)
          })
        }, 300) // Increased delay
      }
      
    } catch (error) {
      console.error('Error loading initial media:', error)
      // Fallback to regular loading
      loadMoreMedia(true)
    } finally {
      setLoading(false)
    }
  }, [loading, currentMedia, filterTag, activeTag, activeAlbum?.id, mediaType, videoFiltersApplied])

  const scrollToCurrentMedia = () => {
    if (!scrollContainerRef.current) {
      console.log('Scroll container not available yet')
      return
    }
    
    if (allMedia.length === 0) {
      console.log('No media data available for scrolling')
      return
    }
    
    const currentIndex = allMedia.findIndex(media => {
      const mediaId = media.id
      const mediaType = media.type
      const currentId = currentMedia?.id
      const currentType = currentMedia?.type
      
      const matchesById = mediaId === currentId
      const matchesByIdAndType = mediaId === currentId && mediaType === currentType
      const matches = currentType ? matchesByIdAndType : matchesById
      
      return matches
    })
    
    console.log('Scrolling to current media:', { 
      currentMediaId: currentMedia?.id, 
      currentMediaType: currentMedia?.type,
      foundIndex: currentIndex,
      totalMedia: allMedia.length,
      sidebarArrayIndex: currentIndex
    })
    
    if (currentIndex >= 0 && scrollContainerRef.current) {
      // Wait a bit for the DOM to update after media is loaded
      setTimeout(() => {
        if (!scrollContainerRef.current) return
        
        // More accurate calculation based on actual thumbnail size and spacing
        const thumbnailHeight = 120 // Updated height for better visibility
        const gap = 12 // Increased gap between thumbnails (space-y-3 = 0.75rem = 12px)
        const itemHeight = thumbnailHeight + gap
        const containerHeight = scrollContainerRef.current.clientHeight
        
        // Calculate scroll position to center the item in view
        const targetScrollTop = Math.max(0, 
          (currentIndex * itemHeight) - (containerHeight / 2) + (itemHeight / 2)
        )
        
        console.log('Scroll calculation:', {
          currentIndex,
          itemHeight,
          containerHeight,
          targetScrollTop,
          currentScrollTop: scrollContainerRef.current.scrollTop
        })
        
        // Smooth scroll to the position
        scrollContainerRef.current.scrollTo({
          top: targetScrollTop,
          behavior: 'smooth'
        })
        
        console.log('Initiated scroll to position:', { 
          targetScrollTop, 
          itemHeight, 
          currentIndex,
          containerHeight 
        })
      }, 100) // Small delay to ensure DOM is ready
    } else if (currentMedia) {
      console.log('Could not find current media in loaded list:', {
        currentMediaId: currentMedia.id,
        currentMediaType: currentMedia.type,
        totalLoadedItems: allMedia.length,
        loadedMediaIds: allMedia.map((m, i) => ({ index: i, id: m.id, type: m.type })).slice(0, 10)
      })
    }
  }

  // Scroll event handler for infinite scrolling
  const handleScroll = useCallback(() => {
    if (!scrollContainerRef.current || loading || loadingMore || !hasMore) return
    
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current
    const threshold = 300 // Increased threshold to make scrolling less sensitive
    
    if (scrollTop + clientHeight >= scrollHeight - threshold) {
      console.log('Loading more media due to scroll')
      loadMoreMedia(false)
    }
  }, [loading, loadingMore, hasMore, loadMoreMedia])

  // Callback to handle when image dimensions are detected
  const handleImageDimensions = (mediaId: number, mediaType: string, width: number, height: number) => {
    const key = `${mediaType}-${mediaId}`
    setImageDimensions(prev => ({
      ...prev,
      [key]: { width, height }
    }))
  }

  // Handle rotation of images
  const handleRotateImage = (mediaId: number, mediaType: string, e: React.MouseEvent) => {
    e.stopPropagation() // Prevent thumbnail click
    const key = `${mediaType}-${mediaId}`
    setImageRotations(prev => {
      const currentRotation = prev[key] || 0
      const newRotation = (currentRotation + 90) % 360
      console.log(`Rotating ${key}: ${currentRotation}° → ${newRotation}°`)
      return {
        ...prev,
        [key]: newRotation
      }
    })
  }

  const currentIndex = allMedia.findIndex(media => {
    const mediaId = media.id
    const mediaType = media.type
    const currentId = currentMedia?.id
    const currentType = currentMedia?.type
    
    // Try multiple matching strategies
    const matchesById = mediaId === currentId
    const matchesByIdAndType = mediaId === currentId && mediaType === currentType
    const matches = currentType ? matchesByIdAndType : matchesById
    
    if (matches) {
      console.log('Found matching media:', { 
        mediaId, 
        mediaType, 
        currentId, 
        currentType,
        matchStrategy: currentType ? 'id+type' : 'id-only'
      })
    }
    return matches
  })

  const resolvedCurrentMedia = currentIndex >= 0 ? allMedia[currentIndex] : null
  const displayedMedia = resolvedCurrentMedia || currentMedia

  const goToPrevious = () => {
    if (currentIndex > 0) {
      const prevMedia = allMedia[currentIndex - 1]
      console.log('Going to previous media via button:', prevMedia.id)
      isManualClickRef.current = false // This is programmatic navigation
      setShouldAutoScroll(true) // Enable auto-scroll for programmatic navigation
      onMediaChange(prevMedia)
    }
  }

  const goToNext = () => {
    if (currentIndex < allMedia.length - 1) {
      const nextMedia = allMedia[currentIndex + 1]
      console.log('Going to next media via button:', nextMedia.id)
      isManualClickRef.current = false // This is programmatic navigation
      setShouldAutoScroll(true) // Enable auto-scroll for programmatic navigation
      onMediaChange(nextMedia)
    }
  }

  const handleThumbnailClick = (media: any) => {
    console.log('Thumbnail clicked, preventing auto-scroll:', media.id)
    isManualClickRef.current = true // Mark as manual click
    setShouldAutoScroll(false) // Disable auto-scroll for manual clicks
    onMediaChange(media)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose()
    } else if (e.key === 'ArrowLeft') {
      goToPrevious()
    } else if (e.key === 'ArrowRight') {
      goToNext()
    }
  }

  // ALL HOOKS MUST BE CALLED BEFORE ANY CONDITIONAL RETURNS
  
  // Load media when component mounts or filters change (but NOT when currentMedia changes)
  useEffect(() => {
    if (isOpen) {
      // Reset tracking ref when opening or filters change
      lastLoadedForMediaRef.current = null
      
      // Reset and load first chunk of media for the current context
      console.log('MediaViewer loading media chunks for context:', { 
        filterTag, 
        activeTag, 
        activeAlbum: activeAlbum?.name || activeAlbum?.id, 
        mediaType
      })
      setAllMedia([])
      setHasMore(true)
      
      // Enable auto-scroll for initial load from main gallery
      setShouldAutoScroll(true)
      
      // Load enough data to include the current media
      loadInitialDataWithCurrentMedia()
    }
  }, [isOpen, filterTag, activeTag, activeAlbum?.id, mediaType]) // Removed currentMedia?.id to prevent constant refreshing

  // Handle when currentMedia changes to one not in loaded data (only on initial open)
  useEffect(() => {
    if (isOpen && currentMedia && allMedia.length > 0) {
      const currentMediaKey = `${currentMedia.type || 'photo'}-${currentMedia.id}`
      
      // Check if current media exists in loaded data
      const mediaExists = allMedia.some(media => {
        const matchesById = media.id === currentMedia.id
        const matchesByIdAndType = media.id === currentMedia.id && media.type === currentMedia.type
        return currentMedia.type ? matchesByIdAndType : matchesById
      })

      // Only reload if:
      // 1. Current media is not in loaded data AND
      // 2. We haven't already loaded data for this specific media
      if (!mediaExists && lastLoadedForMediaRef.current !== currentMediaKey) {
        console.log('Current media not in loaded data, reloading once for:', currentMediaKey)
        
        lastLoadedForMediaRef.current = currentMediaKey
        setAllMedia([])
        setHasMore(true)
        setShouldAutoScroll(true)
        loadInitialDataWithCurrentMedia()
      }
    }
  }, [currentMedia?.id, currentMedia?.type, allMedia.length]) // Only react to media changes when we have data

  // Separate effect to handle auto-scroll when media changes
  useEffect(() => {
    console.log('Auto-scroll useEffect triggered:', {
      isOpen,
      currentMedia: currentMedia ? { id: currentMedia.id, type: currentMedia.type } : null,
      allMediaLength: allMedia.length,
      shouldAutoScroll,
      isManualClick: isManualClickRef.current
    })
    
    if (isOpen && currentMedia && allMedia.length > 0 && shouldAutoScroll && !isManualClickRef.current) {
      console.log('Auto-scroll conditions met, checking if media exists in data')
      
      // Only scroll if we can find the media in the current list
      const mediaExists = allMedia.some(media => {
        const matchesById = media.id === currentMedia.id
        const matchesByIdAndType = media.id === currentMedia.id && media.type === currentMedia.type
        return currentMedia.type ? matchesByIdAndType : matchesById
      })
      
      console.log('Media exists in data:', mediaExists)
      
      if (mediaExists) {
        // Increased timeout to ensure DOM is fully updated after data load
        console.log('Scheduling auto-scroll in 400ms')
        setTimeout(() => {
          console.log('Executing auto-scroll to current media')
          // Wait for next frame to ensure DOM is rendered
          requestAnimationFrame(() => {
            scrollToCurrentMedia()
            setShouldAutoScroll(false)
          })
        }, 400) // Further increased delay
      } else {
        console.log('Current media not found in loaded data, cannot auto-scroll')
      }
    }
    
    // Reset the manual click flag after handling
    if (isManualClickRef.current) {
      setTimeout(() => {
        isManualClickRef.current = false
      }, 200)
    }
  }, [currentMedia?.id, shouldAutoScroll, allMedia.length]) // Added allMedia.length to dependencies

  // Add scroll event listener for infinite scrolling
  useEffect(() => {
    const scrollContainer = scrollContainerRef.current
    if (scrollContainer) {
      // Throttle scroll events to make them less sensitive
      let scrollTimeout: NodeJS.Timeout
      const throttledHandleScroll = () => {
        clearTimeout(scrollTimeout)
        scrollTimeout = setTimeout(handleScroll, 250) // Increased delay for less sensitivity
      }
      
      scrollContainer.addEventListener('scroll', throttledHandleScroll, { passive: true })
      return () => {
        clearTimeout(scrollTimeout)
        scrollContainer.removeEventListener('scroll', throttledHandleScroll)
      }
    }
  }, [handleScroll])

  // Debug log to check props - minimize frequency
  console.log('MediaViewer render:', {
  }, [shouldAutoScroll, currentMedia?.id]) // Simplified dependency array

  // Debug log to check props - minimize frequency
  console.log('MediaViewer render:', {
    isOpen,
    currentMediaId: currentMedia?.id,
    currentMediaType: currentMedia?.type,
    allMediaCount: allMedia.length,
    currentMedia: currentMedia ? { id: currentMedia.id, type: currentMedia.type } : null
  })

  // NOW SAFE TO HAVE CONDITIONAL RETURNS AFTER ALL HOOKS
  if (!isOpen) {
    return null
  }

  if (!currentMedia) {
    return null
  }

  return (
    <div 
      className="fixed inset-0 bg-black z-50 flex" 
      onKeyDown={handleKeyDown}
      tabIndex={-1}
    >
      {/* Main content area */}
      <div className="flex-1 flex flex-col relative">
        {/* Header with close button */}
        <div className="flex justify-between items-center p-4 bg-black/80 relative z-20">
          <div className="flex items-center space-x-4">
            <span className="text-white text-sm">
              {currentIndex + 1} of {allMedia.length}{hasMore ? '+' : ''}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20"
          >
            <HiX className="w-6 h-6 text-white" />
          </button>
        </div>

        {/* Navigation arrows - positioned absolutely over the content */}
        <button
          onClick={goToPrevious}
          disabled={currentIndex <= 0}
          className="absolute left-4 top-1/2 transform -translate-y-1/2 p-3 rounded-full bg-black/60 hover:bg-black/80 disabled:opacity-30 disabled:cursor-not-allowed z-30 transition-all"
        >
          <HiChevronLeft className="w-8 h-8 text-white" />
        </button>
        
        <button
          onClick={goToNext}
          disabled={currentIndex >= allMedia.length - 1}
          className="absolute right-[280px] top-1/2 transform -translate-y-1/2 p-3 rounded-full bg-black/60 hover:bg-black/80 disabled:opacity-30 disabled:cursor-not-allowed z-30 transition-all"
        >
          <HiChevronRight className="w-8 h-8 text-white" />
        </button>

        {/* Media content */}
        <div className="flex-1 flex items-center justify-center p-4 min-h-0 overflow-hidden">
          {displayedMedia?.type === 'video' ? (
            <VideoViewer 
              video={displayedMedia}
              onPrevious={goToPrevious}
              onNext={goToNext}
              hasPrevious={currentIndex > 0}
              hasNext={currentIndex < allMedia.length - 1}
              currentIndex={currentIndex}
              totalCount={allMedia.length}
            />
          ) : (
            displayedMedia && <PhotoViewer media={displayedMedia} />
          )}
        </div>
      </div>

      {/* Right sidebar with thumbnails */}
      <div className="w-64 bg-gray-900 flex flex-col">
        <div className="p-4 border-b border-gray-700">
          <h3 className="text-white font-medium">
            Media ({allMedia.length}{hasMore ? '+' : ''})
            {loading && <span className="text-gray-400 text-sm ml-2">Loading...</span>}
          </h3>
        </div>
        
        <div 
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto p-2 space-y-3"
        >
          {loading && allMedia.length === 0 ? (
            <div className="text-white text-center py-8">Loading media...</div>
          ) : (
            allMedia.map((media, index) => {
              // More flexible matching logic to handle different media object structures
              const mediaId = media.id
              const mediaType = media.type
              const currentId = currentMedia?.id
              const currentType = currentMedia?.type
              
              // Try multiple matching strategies
              const isSelectedById = mediaId === currentId
              const isSelectedByIdAndType = mediaId === currentId && mediaType === currentType
              const isSelected = currentType ? isSelectedByIdAndType : isSelectedById
              
              // Detect orientation based on width/height (use client-side detected dimensions if available)
              const dimensionKey = `${media.type}-${media.id}`
              const detectedDimensions = imageDimensions[dimensionKey]
              const width = detectedDimensions?.width || media.width || 0
              const height = detectedDimensions?.height || media.height || 0
              const isPortrait = height > width && width > 0 && height > 0 // Ensure both dimensions are valid
              const isSquare = width > 0 && height > 0 && Math.abs(width - height) < Math.min(width, height) * 0.1 // Within 10% difference
              
              // Enhanced debug logging for orientation
              if (index < 5 || isSelected) {
                console.log(`Media ${index} orientation debug:`, {
                  mediaId,
                  mediaType,
                  serverWidth: media.width,
                  serverHeight: media.height,
                  detectedWidth: detectedDimensions?.width,
                  detectedHeight: detectedDimensions?.height,
                  finalWidth: width,
                  finalHeight: height,
                  isPortrait,
                  isSquare,
                  aspectRatio: width > 0 ? (height / width).toFixed(2) : 'unknown',
                  orientation: isPortrait ? 'PORTRAIT' : isSquare ? 'SQUARE' : 'LANDSCAPE',
                  finalIsSelected: isSelected
                })
              }
              
              // Get rotation for this image
              const key = `${media.type}-${media.id}`
              const rotation = imageRotations[key] || 0
              
              console.log(`Rendering thumbnail ${key} with rotation: ${rotation}°`)
              
              return (
                <div
                  key={`${media.type}-${media.id}`}
                  className={`relative cursor-pointer rounded-md overflow-hidden border-2 transition-all duration-300 ${
                    isSelected 
                      ? 'border-blue-500 ring-2 ring-blue-500/50 shadow-lg scale-105' 
                      : 'border-transparent hover:border-gray-600 hover:shadow-md'
                  }`}
                  onClick={() => handleThumbnailClick(media)}
                  style={{ height: '120px' }} // Fixed height container
                >
                  <div 
                    className={`w-full h-full flex items-center justify-center bg-gray-800`}
                  >
                    <LazyThumbnail 
                      item={media} 
                      rotation={rotation}
                      onImageLoad={(width, height) => handleImageDimensions(media.id, media.type, width, height)}
                    />
                  </div>
                  
                  {/* Rotate button */}
                  <button
                    onClick={(e) => handleRotateImage(media.id, media.type, e)}
                    className="absolute top-1 left-1 w-6 h-6 bg-black/70 hover:bg-black/90 rounded-full flex items-center justify-center text-white text-xs transition-all"
                    title={`Rotate (currently ${rotation}°)`}
                  >
                    ↻
                  </button>
                  {/* Debug indicator for selected item */}
                  {isSelected && (
                    <div className="absolute top-1 right-1 w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                  )}
                  {/* Enhanced orientation indicator for debugging */}
                  <div className={`absolute bottom-1 left-1 w-3 h-3 rounded-full border border-white text-white text-xs flex items-center justify-center font-bold ${
                    isPortrait ? 'bg-green-500' : isSquare ? 'bg-yellow-500' : 'bg-red-500'
                  }`}>
                    {isPortrait ? 'P' : isSquare ? 'S' : 'L'}
                  </div>
                </div>
              )
            })
          )}
          
          {loadingMore && (
            <div className="text-white text-center py-4">Loading more...</div>
          )}
          
          {!hasMore && allMedia.length > 0 && (
            <div className="text-gray-400 text-center py-4 text-sm">
              All media loaded
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
