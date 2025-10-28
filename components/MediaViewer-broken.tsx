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
  
  // Media viewer's own media state - start empty, will load in chunks
  const [allMedia, setAllMedia] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [offset, setOffset] = useState(0)
  const ITEMS_PER_PAGE = 50

  // Load media in chunks for better performance
  const loadMoreMedia = async (resetData = false) => {
    if (loading || loadingMore) return
    
    const currentOffset = resetData ? 0 : offset
    const isInitialLoad = resetData || currentOffset === 0
    
    if (isInitialLoad) {
      setLoading(true)
    } else {
      setLoadingMore(true)
    }
    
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

        const photoUrl = '/api/photos' + (photoParams.toString() ? `?${photoParams.toString()}` : `?limit=${ITEMS_PER_PAGE}&offset=${currentOffset}`)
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
        if (activeAlbum?.id) videoParams.set('album_id', String(activeAlbum.id))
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

      // Sort by createdAt descending (most recent first)
      newMedia.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

      if (resetData) {
        setAllMedia(newMedia)
        setOffset(ITEMS_PER_PAGE)
      } else {
        setAllMedia(prev => [...prev, ...newMedia])
        setOffset(currentOffset + ITEMS_PER_PAGE)
      }
      
      // Update pagination state
      setHasMore(newMedia.length === ITEMS_PER_PAGE) // If we got less than requested, no more data
      
      console.log('Loaded media chunk:', { 
        newItems: newMedia.length,
        totalLoaded: resetData ? newMedia.length : allMedia.length + newMedia.length,
        hasMore: newMedia.length === ITEMS_PER_PAGE
      })
    } catch (error) {
      console.error('Error loading media:', error)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  // Legacy function - replaced by loadMoreMedia with infinite scrolling
  const loadCompleteMediaSet = async () => {
    // This function is deprecated - using loadMoreMedia instead
    console.warn('loadCompleteMediaSet is deprecated - use loadMoreMedia instead')
  }
    setLoading(true)
    let completeMedia: any[] = []
    
    try {
      // Load ALL photos if needed
      if (mediaType === 'photos' || mediaType === 'all') {
        const photoParams = new URLSearchParams()
        if (filterTag) photoParams.set('tag', filterTag)
        if (activeTag) photoParams.set('tag', activeTag)
        if (activeAlbum?.id) photoParams.set('album_id', String(activeAlbum.id))
        // Set a very high limit to get all photos
        photoParams.set('limit', '10000')

        const photoUrl = '/api/photos' + (photoParams.toString() ? `?${photoParams.toString()}` : '?limit=10000')
        console.log('Fetching ALL photos from:', photoUrl)
        
        const photosResponse = await fetch(photoUrl)
        if (photosResponse.ok) {
          const photos = await photosResponse.json()
          const allPhotos = photos.map((p: any) => ({ ...p, type: 'photo' }))
          completeMedia = [...completeMedia, ...allPhotos]
          console.log('Loaded photos:', allPhotos.length)
        } else {
          console.error('Failed to fetch photos:', photosResponse.status)
        }
      }

      // Load ALL videos if needed
      if (mediaType === 'videos' || mediaType === 'all') {
        const videoParams = new URLSearchParams()
        if (filterTag) videoParams.set('tag', filterTag)
        if (activeTag) videoParams.set('tag', activeTag)
        if (activeAlbum?.id) videoParams.set('album_id', String(activeAlbum.id))
        // Set a very high limit to get all videos
        videoParams.set('limit', '10000')
        videoParams.set('includeStreamUrls', 'true')  // Include streaming URLs for playback

        const videoUrl = `/api/videos?${videoParams.toString()}`
        console.log('Fetching ALL videos from:', videoUrl)
        
        const videosResponse = await fetch(videoUrl)
        if (videosResponse.ok) {
          const videos = await videosResponse.json()
          const allVideos = videos.map((v: any) => ({ ...v, type: 'video' }))
          completeMedia = [...completeMedia, ...allVideos]
          console.log('Loaded videos:', allVideos.length)
        } else {
          console.error('Failed to fetch videos:', videosResponse.status)
        }
      }

      // Sort by createdAt descending (most recent first)
      completeMedia.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

      setAllMedia(completeMedia)
      setHasMore(false) // We have all the media
      
      console.log('Loaded complete media set:', { 
        total: completeMedia.length,
        photos: completeMedia.filter(m => m.type === 'photo').length,
        videos: completeMedia.filter(m => m.type === 'video').length
      })
    } catch (error) {
      console.error('Error loading complete media set:', error)
    } finally {
      setLoading(false)
    }
  }

  const scrollToCurrentMedia = () => {
    const currentIndex = allMedia.findIndex(media => media.id === currentMedia?.id)
    if (currentIndex >= 0 && scrollContainerRef.current) {
      const thumbnailHeight = 100 // Approximate height of each thumbnail
      const scrollTop = currentIndex * thumbnailHeight
      scrollContainerRef.current.scrollTop = scrollTop
    }
  }

  // Scroll event handler for infinite scrolling
  const handleScroll = useCallback(() => {
    if (!scrollContainerRef.current || loading || loadingMore || !hasMore) return
    
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current
    const threshold = 100 // Load more when 100px from bottom
    
    if (scrollTop + clientHeight >= scrollHeight - threshold) {
      loadMoreMedia(false)
    }
  }, [loading, loadingMore, hasMore, loadMoreMedia])

  const currentIndex = allMedia.findIndex(media => media.id === currentMedia?.id)

  const goToPrevious = () => {
    if (currentIndex > 0) {
      const prevMedia = allMedia[currentIndex - 1]
      onMediaChange(prevMedia)
    }
  }

  const goToNext = () => {
    if (currentIndex < allMedia.length - 1) {
      const nextMedia = allMedia[currentIndex + 1]
      onMediaChange(nextMedia)
    }
  }

  const handleThumbnailClick = (media: any) => {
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
  
  // Load media when component mounts or filters change
  useEffect(() => {
    if (isOpen) {
      // Reset and load first chunk of media for the current context
      console.log('MediaViewer loading media chunks for context:', { 
        filterTag, 
        activeTag, 
        activeAlbum: activeAlbum?.name || activeAlbum?.id, 
        mediaType 
      })
      setAllMedia([])
      setOffset(0)
      setHasMore(true)
      loadMoreMedia(true)
    }
  }, [isOpen, filterTag, activeTag, activeAlbum?.id, mediaType])

  // Add scroll event listener for infinite scrolling
  useEffect(() => {
    const scrollContainer = scrollContainerRef.current
    if (scrollContainer) {
      scrollContainer.addEventListener('scroll', handleScroll)
      return () => scrollContainer.removeEventListener('scroll', handleScroll)
    }
  }, [handleScroll])

  useEffect(() => {
    if (isOpen && currentMedia && allMedia.length > 0) {
      scrollToCurrentMedia()
    }
  }, [isOpen, currentMedia, allMedia])

  // Debug log to check props - minimize frequency
  console.log('MediaViewer render:', {
    isOpen,
    currentMediaId: currentMedia?.id,
    allMediaCount: allMedia.length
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
              {currentIndex + 1} of {allMedia.length}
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
          className="absolute right-[340px] top-1/2 transform -translate-y-1/2 p-3 rounded-full bg-black/60 hover:bg-black/80 disabled:opacity-30 disabled:cursor-not-allowed z-30 transition-all"
        >
          <HiChevronRight className="w-8 h-8 text-white" />
        </button>

        {/* Media content */}
        <div className="flex-1 flex items-center justify-center p-4">
          {currentMedia.type === 'video' ? (
            <VideoViewer 
              video={currentMedia}
              onPrevious={goToPrevious}
              onNext={goToNext}
              hasPrevious={currentIndex > 0}
              hasNext={currentIndex < allMedia.length - 1}
              currentIndex={currentIndex}
              totalCount={allMedia.length}
            />
          ) : (
            <PhotoViewer media={currentMedia} />
          )}
        </div>
      </div>

      {/* Right sidebar with thumbnails */}
      <div className="w-80 bg-gray-900 flex flex-col">
        <div className="p-4 border-b border-gray-700">
          <h3 className="text-white font-medium">
            Media ({allMedia.length})
            {loading && <span className="text-gray-400 text-sm ml-2">Loading...</span>}
          </h3>
        </div>
        
        <div 
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto p-2 space-y-2"
        >
          {loading && allMedia.length === 0 ? (
            <div className="text-white text-center py-8">Loading media...</div>
          ) : (
            allMedia.map((media, index) => (
              <div
                key={`${media.type}-${media.id}`}
                className={`cursor-pointer rounded-lg overflow-hidden border-2 transition-all duration-200 ${
                  media.id === currentMedia.id 
                    ? 'border-blue-500 ring-2 ring-blue-500/50' 
                    : 'border-transparent hover:border-gray-600'
                }`}
                onClick={() => handleThumbnailClick(media)}
              >
                <LazyThumbnail item={media} />
              </div>
            ))
          )}
          
          {loadingMore && (
            <div className="text-white text-center py-4">Loading more...</div>
          )}
        </div>
      </div>
    </div>
  )
}