'use client'
import { useEffect, useState, useCallback, useRef } from 'react'
import { HiPhotograph, HiVideoCamera, HiViewGrid, HiRefresh, HiCheck, HiCog, HiCollection, HiPlus, HiTag } from 'react-icons/hi'
import { BiLoaderAlt } from 'react-icons/bi'
import { MdPhoto, MdMovie, MdGridView } from 'react-icons/md'
import AlbumSidebar from '@/components/AlbumSidebar'
import Toolbar from '@/components/Toolbar'
import Uploader from '@/components/Uploader'
import Gallery from '@/components/Gallery'
import VideoPlayer from '@/components/VideoPlayer'
import TagModal from '@/components/TagModal'
import UntagModal from '@/components/UntagModal'
import TagManagement from '@/components/TagManagement'
import Configuration from '@/components/Configuration'

export default function Page(){
  const [media, setMedia] = useState<any[]>([])
  const [totalCounts, setTotalCounts] = useState({ photos: 0, videos: 0 })
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [currentOffset, setCurrentOffset] = useState(0)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [tags, setTags] = useState<any[]>([])
  const [albums, setAlbums] = useState<any[]>([])
  const [activeAlbum, setActiveAlbum] = useState<any | null>(null)
  const [filterTag, setFilterTag] = useState('')
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [mediaType, setMediaType] = useState<'photos' | 'videos' | 'all'>('all')
  
  // Video player state
  const [currentVideo, setCurrentVideo] = useState<any | null>(null)
  const [isVideoPlayerOpen, setIsVideoPlayerOpen] = useState(false)
  
  // Tag modal state
  const [isTagModalOpen, setIsTagModalOpen] = useState(false)
  const [isUntagModalOpen, setIsUntagModalOpen] = useState(false)
  
  // Tag management state
  const [showTagManagement, setShowTagManagement] = useState(false)
  
  // Active section state (albums, tags, or config)
  const [activeSection, setActiveSection] = useState<'albums' | 'tags' | 'config'>('albums')
  
  // Ref for scrollable container
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const videos = media.filter(m => m.type === 'video')
  const selectedMedia = media.filter(item => selected.has(item.id))
  const ITEMS_PER_PAGE = 20

  const refresh = useCallback(async (append = false) => {
    if (!append) {
      setLoading(true)
      setCurrentOffset(0)
      setMedia([])
    } else {
      setLoadingMore(true)
    }
    
    const offset = append ? currentOffset : 0
    let allMedia: any[] = append ? [...media] : []
    
    try {
      // Get counts first with the fast stats API
      if (!append) {
        const statsUrl = '/api/stats' + (filterTag || activeTag || activeAlbum?.id ? `?${new URLSearchParams({
          ...(filterTag && { tag: filterTag }),
          ...(activeTag && { tag: activeTag }),
          ...(activeAlbum?.id && { album_id: String(activeAlbum.id) })
        })}` : '')
        
        const statsResponse = await fetch(statsUrl)
        if (statsResponse.ok) {
          const stats = await statsResponse.json()
          setTotalCounts({ photos: stats.photos, videos: stats.videos })
        }
      }
      
      // Load actual data based on selected media type with pagination
      let hasMorePhotos = false
      if (mediaType === 'photos' || mediaType === 'all') {
        const photoUrl = '/api/photos' + (filterTag || activeTag || activeAlbum?.id ? `?${new URLSearchParams({
          ...(filterTag && { tag: filterTag }),
          ...(activeTag && { tag: activeTag }),
          ...(activeAlbum?.id && { album_id: String(activeAlbum.id) })
        })}` : '')
        
        const photoResponse = await fetch(photoUrl)
        if (photoResponse.ok) {
          const photos = await photoResponse.json()
          const newPhotos = photos.slice(offset, offset + ITEMS_PER_PAGE).map((p: any) => ({ ...p, type: 'photo' }))
          allMedia = [...allMedia, ...newPhotos]
          hasMorePhotos = newPhotos.length === ITEMS_PER_PAGE && offset + ITEMS_PER_PAGE < photos.length
        }
      }
      
      let hasMoreVideos = false
      if (mediaType === 'videos' || mediaType === 'all') {
        const videoUrl = '/api/videos?' + new URLSearchParams({
          ...(filterTag && { tag: filterTag }),
          ...(activeTag && { tag: activeTag }),
          ...(activeAlbum?.id && { album_id: String(activeAlbum.id) }),
          limit: String(ITEMS_PER_PAGE),
          offset: String(offset)
        })
        
        const videoResponse = await fetch(videoUrl)
        if (videoResponse.ok) {
          const videos = await videoResponse.json()
          const newVideos = videos.map((v: any) => ({ ...v, type: 'video' }))
          allMedia = [...allMedia, ...newVideos]
          hasMoreVideos = videos.length === ITEMS_PER_PAGE
        }
      }
      
      // Set hasMore based on media type
      if (mediaType === 'photos') {
        setHasMore(hasMorePhotos)
      } else if (mediaType === 'videos') {
        setHasMore(hasMoreVideos)
      } else {
        // For 'all' mode, we have more if either photos or videos have more
        setHasMore(hasMorePhotos || hasMoreVideos)
      }
      
      // Sort by creation date
      allMedia.sort((a, b) => new Date(b.created_at || b.createdAt || 0).getTime() - new Date(a.created_at || a.createdAt || 0).getTime())
      
      setMedia(allMedia)
      setCurrentOffset(offset + ITEMS_PER_PAGE)
    } catch (error) {
      console.error('Failed to refresh media:', error)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [filterTag, activeTag, activeAlbum, mediaType, currentOffset, media])

  const loadMore = useCallback(() => {
    if (!loadingMore && hasMore) {
      console.log('Loading more content...', { loadingMore, hasMore, mediaLength: media.length })
      refresh(true)
    } else {
      console.log('Cannot load more:', { loadingMore, hasMore, mediaLength: media.length })
    }
  }, [loadingMore, hasMore, refresh, media.length])

  // Infinite scroll functionality
  useEffect(() => {
    if (showTagManagement) return // Don't set up scroll listener in tag management

    const handleScroll = (e?: Event) => {
      let scrollTop: number, clientHeight: number, scrollHeight: number
      
      if (e && e.target) {
        // Container scroll
        const target = e.target as HTMLElement
        scrollTop = target.scrollTop
        clientHeight = target.clientHeight
        scrollHeight = target.scrollHeight
      } else {
        // Window scroll fallback
        scrollTop = window.pageYOffset || document.documentElement.scrollTop
        clientHeight = window.innerHeight
        scrollHeight = document.documentElement.offsetHeight
      }

      const distanceFromBottom = scrollHeight - (scrollTop + clientHeight)

      // Load more when user is within 200px of the bottom
      if (distanceFromBottom <= 200 && hasMore && !loadingMore) {
        console.log('Scroll trigger:', { 
          scrollTop, 
          clientHeight, 
          scrollHeight, 
          distanceFromBottom,
          hasMore,
          loadingMore
        })
        loadMore()
      }
    }

    const throttledHandleScroll = throttle(handleScroll, 200)
    
    // Use ref to get the scrollable container
    const scrollContainer = scrollContainerRef.current
    
    if (scrollContainer) {
      scrollContainer.addEventListener('scroll', throttledHandleScroll)
      console.log('Attached scroll listener to container via ref')
      
      return () => {
        scrollContainer.removeEventListener('scroll', throttledHandleScroll)
      }
    } else {
      // Fallback to window scroll
      const windowScrollHandler = () => throttledHandleScroll()
      window.addEventListener('scroll', windowScrollHandler)
      console.log('Attached scroll listener to window (fallback)')
      
      return () => {
        window.removeEventListener('scroll', windowScrollHandler)
      }
    }
  }, [loadMore, showTagManagement, hasMore, loadingMore])

  // Throttle function to limit scroll event frequency
  const throttle = (func: Function, delay: number) => {
    let timeoutId: NodeJS.Timeout
    let lastExecTime = 0
    return function (this: any, ...args: any[]) {
      const currentTime = Date.now()
      
      if (currentTime - lastExecTime > delay) {
        func.apply(this, args)
        lastExecTime = currentTime
      } else {
        clearTimeout(timeoutId)
        timeoutId = setTimeout(() => {
          func.apply(this, args)
          lastExecTime = Date.now()
        }, delay - (currentTime - lastExecTime))
      }
    }
  }

  useEffect(() => { (async () => {
    setTags(await fetch('/api/tags').then(r=>r.json()))
    setAlbums(await fetch('/api/albums/stats').then(r=>r.json()))
    await refresh()
  })() }, [])

  useEffect(() => { refresh() }, [filterTag, activeAlbum, activeTag, mediaType])

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+A or Cmd+A to select all
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        e.preventDefault()
        const allIds = new Set(media.map(item => item.id))
        setSelected(allIds)
      }
      // Escape to deselect all
      if (e.key === 'Escape') {
        setSelected(new Set())
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [media])

  const onUpload = async (files: File[], tagCsv: string, albumTitle: string) => {
    const fd = new FormData()
    files.forEach(f => fd.append('files', f))
    if (tagCsv) fd.append('tag_names', tagCsv)
    if (albumTitle) fd.append('album_title', albumTitle)
    await fetch('/api/photos', { method: 'POST', body: fd })
    await refresh()
  }

  const onDelete = async () => {
    if (selected.size === 0) return
    
    // Group selected items by type
    const selectedPhotos = media.filter(item => selected.has(item.id) && item.type === 'photo').map(item => item.id)
    const selectedVideos = media.filter(item => selected.has(item.id) && item.type === 'video').map(item => item.id)
    
    // Delete photos and videos separately
    if (selectedPhotos.length > 0) {
      await fetch('/api/photos', { method: 'DELETE', body: JSON.stringify(selectedPhotos) })
    }
    if (selectedVideos.length > 0) {
      await fetch('/api/videos', { method: 'DELETE', body: JSON.stringify(selectedVideos) })
    }
    
    setSelected(new Set())
    await refresh()
  }

  const onSelectNone = () => {
    setSelected(new Set())
  }

  const onSelectAll = () => {
    const allIds = new Set(media.map(item => item.id))
    setSelected(allIds)
  }

  const onCreateAlbum = async (title: string) => {
    if (!title.trim()) return
    const a = await fetch(`/api/albums?title=${encodeURIComponent(title)}`, { method: 'POST' }).then(r=>r.json())
    // Refresh albums with stats
    const updatedAlbums = await fetch('/api/albums/stats').then(r=>r.json())
    setAlbums(updatedAlbums)
  }

  const handleCreateAlbum = () => {
    const title = prompt('Enter album name:')
    if (title && title.trim()) {
      onCreateAlbum(title.trim())
    }
  }

  // Video player functions
  const handleVideoClick = (video: any) => {
    console.log('handleVideoClick called with:', video) // Debug log
    setCurrentVideo(video)
    setIsVideoPlayerOpen(true)
  }

  const handleVideoPlayerClose = () => {
    setIsVideoPlayerOpen(false)
    setCurrentVideo(null)
  }

  const handlePreviousVideo = () => {
    const currentIndex = videos.findIndex(v => v.id === currentVideo?.id)
    if (currentIndex > 0) {
      setCurrentVideo(videos[currentIndex - 1])
    }
  }

  const handleNextVideo = () => {
    const currentIndex = videos.findIndex(v => v.id === currentVideo?.id)
    if (currentIndex < videos.length - 1) {
      setCurrentVideo(videos[currentIndex + 1])
    }
  }

  // Tag functions
  const handleApplyTagClick = () => {
    if (selected.size > 0) {
      setIsTagModalOpen(true)
    }
  }

  const handleUntagClick = () => {
    if (selected.size > 0) {
      setIsUntagModalOpen(true)
    }
  }

  const handleApplyTag = async (tagName: string) => {
    try {
      const selectedPhotos = Array.from(selected).filter(id => 
        media.find(item => item.id === id && item.type === 'photo')
      )
      const selectedVideos = Array.from(selected).filter(id => 
        media.find(item => item.id === id && item.type === 'video')
      )

      // Apply tags to photos
      if (selectedPhotos.length > 0) {
        await fetch('/api/tags', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tagName,
            mediaIds: selectedPhotos,
            mediaType: 'photo'
          })
        })
      }

      // Apply tags to videos
      if (selectedVideos.length > 0) {
        await fetch('/api/tags', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tagName,
            mediaIds: selectedVideos,
            mediaType: 'video'
          })
        })
      }

      // Refresh data and tags
      setTags(await fetch('/api/tags').then(r => r.json()))
      await refresh()
      setSelected(new Set())
    } catch (error) {
      console.error('Failed to apply tag:', error)
      throw error
    }
  }

  const handleRemoveTag = async (tagName: string) => {
    try {
      const selectedPhotos = Array.from(selected).filter(id => 
        media.find(item => item.id === id && item.type === 'photo')
      )
      const selectedVideos = Array.from(selected).filter(id => 
        media.find(item => item.id === id && item.type === 'video')
      )

      // Remove tags from photos
      if (selectedPhotos.length > 0) {
        await fetch('/api/tags', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tagName,
            mediaIds: selectedPhotos,
            mediaType: 'photo'
          })
        })
      }

      // Remove tags from videos
      if (selectedVideos.length > 0) {
        await fetch('/api/tags', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tagName,
            mediaIds: selectedVideos,
            mediaType: 'video'
          })
        })
      }

      // Refresh data and tags
      setTags(await fetch('/api/tags').then(r => r.json()))
      await refresh()
      setSelected(new Set())
    } catch (error) {
      console.error('Failed to remove tag:', error)
      throw error
    }
  }

  const handleSelectTag = (tagName: string | null) => {
    setActiveTag(tagName)
    setActiveAlbum(null) // Clear album selection when selecting tag
    setFilterTag('') // Clear filter tag when selecting from sidebar
  }

  const handleSelectAlbum = (album: any) => {
    setActiveAlbum(album)
    setActiveTag(null) // Clear tag selection when selecting album
  }

  const onAddToAlbum = async (albumId: number) => {
    if (selected.size === 0) return
    await fetch('/api/albums', { method: 'PUT', body: JSON.stringify({ albumId, photoIds: Array.from(selected) }) })
    setSelected(new Set())
    await refresh()
  }



  return (
    <div className="h-screen flex bg-gray-100">
      {/* Sidebar */}
      <div className="w-64 bg-white shadow-lg border-r border-gray-200 flex flex-col">
        <AlbumSidebar 
          albums={albums} 
          active={activeAlbum} 
          onSelect={handleSelectAlbum} 
          onCreate={(title) => console.log('Create album:', title)} 
          mediaType={mediaType}
          tags={tags}
          activeTag={activeTag}
          onSelectTag={handleSelectTag}
          onManageTags={() => setShowTagManagement(true)}
          activeSection={activeSection}
          onSetActiveSection={setActiveSection}
        />
      </div>
      
      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white shadow-sm border-b border-gray-200 p-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-semibold text-gray-900">
              {showTagManagement ? 'Tag Management' : activeSection === 'config' ? 'Configuration' : 'Media Gallery'}
            </h1>
            {!showTagManagement && activeSection !== 'config' && (
              <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1">
                <button 
                  onClick={() => setMediaType('all')}
                  className={`px-3 py-1 rounded text-sm flex items-center gap-2 transition-colors ${
                    mediaType === 'all' 
                      ? 'bg-white shadow text-blue-600 font-medium' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <MdGridView className="w-4 h-4" />
                  All ({totalCounts.photos + totalCounts.videos})
                </button>
                <button 
                  onClick={() => setMediaType('photos')}
                  className={`px-3 py-1 rounded text-sm flex items-center gap-2 transition-colors ${
                    mediaType === 'photos' 
                      ? 'bg-white shadow text-green-600 font-medium' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <MdPhoto className="w-4 h-4" />
                  Photos ({totalCounts.photos})
                </button>
                <button 
                  onClick={() => setMediaType('videos')}
                  className={`px-3 py-1 rounded text-sm flex items-center gap-2 transition-colors ${
                    mediaType === 'videos' 
                      ? 'bg-white shadow text-purple-600 font-medium' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <MdMovie className="w-4 h-4" />
                  Videos ({totalCounts.videos})
                </button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            {showTagManagement && (
              <button
                onClick={() => setShowTagManagement(false)}
                className="px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium bg-blue-100 text-blue-700 hover:bg-blue-200 transition-colors"
              >
                Back to Gallery
              </button>
            )}
            {loading && (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <BiLoaderAlt className="w-4 h-4 animate-spin" />
                Loading...
              </div>
            )}
          </div>
        </div>
        
        {/* Main Content Area */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto bg-gray-50">
          {showTagManagement ? (
            <TagManagement />
          ) : (
            <div className="p-6 space-y-6 max-w-full">
              {/* Toolbar - Only show when NOT in config section */}
              {activeSection !== 'config' && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200">
                  <Toolbar 
                    tags={tags} 
                    filterTag={filterTag} 
                    onFilterTag={setFilterTag} 
                    onDelete={onDelete} 
                    onAddToAlbum={onAddToAlbum} 
                    onSelectNone={onSelectNone} 
                    onSelectAll={onSelectAll} 
                    onApplyTag={handleApplyTagClick}
                    onUntag={handleUntagClick}
                    selectedCount={selected.size} 
                    totalCount={media.length} 
                  />
                </div>
              )}

              {/* Albums Section - Only show when albums is active */}
              {activeSection === 'albums' && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  {/* Header */}
                  <div className="px-6 py-4 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-100 rounded-lg">
                        <HiCollection className="w-6 h-6 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">Albums</h3>
                        <p className="text-sm text-gray-600">
                          Organize your media into collections
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  {/* Content */}
                  <div className="p-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                      {/* All Media Card */}
                      <div
                        onClick={() => handleSelectAlbum(null)}
                        className={`group cursor-pointer rounded-xl border-2 transition-all duration-300 transform hover:scale-105 ${
                          !activeAlbum 
                            ? 'border-blue-500 bg-gradient-to-br from-blue-50 to-blue-100 shadow-lg ring-2 ring-blue-200' 
                            : 'border-gray-200 bg-white hover:border-blue-300 hover:shadow-lg'
                        }`}
                      >
                        <div className="p-5">
                          {/* Icon and Title */}
                          <div className="flex items-center gap-3 mb-4">
                            <div className={`p-3 rounded-xl transition-all duration-300 ${
                              !activeAlbum 
                                ? 'bg-blue-600 shadow-lg' 
                                : 'bg-gray-100 group-hover:bg-blue-100'
                            }`}>
                              <HiViewGrid className={`w-6 h-6 transition-colors ${
                                !activeAlbum ? 'text-white' : 'text-gray-600 group-hover:text-blue-600'
                              }`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className={`font-semibold text-base transition-colors ${
                                !activeAlbum ? 'text-blue-900' : 'text-gray-900 group-hover:text-blue-700'
                              }`}>
                                All Media
                              </h4>
                            </div>
                          </div>
                          
                          {/* Stats */}
                          <div className="space-y-2">
                            <div className={`text-2xl font-bold transition-colors ${
                              !activeAlbum ? 'text-blue-800' : 'text-gray-800'
                            }`}>
                              {totalCounts.photos + totalCounts.videos}
                            </div>
                            <div className="flex items-center gap-4 text-sm">
                              <div className="flex items-center gap-1">
                                <HiPhotograph className="w-4 h-4 text-green-500" />
                                <span className="text-gray-600 font-medium">{totalCounts.photos}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <HiVideoCamera className="w-4 h-4 text-purple-500" />
                                <span className="text-gray-600 font-medium">{totalCounts.videos}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Album Cards */}
                      {albums
                        .filter(album => {
                          const filteredCount = mediaType === 'photos' ? album.photoCount : 
                                              mediaType === 'videos' ? album.videoCount : 
                                              album.photoCount + album.videoCount;
                          
                          if (mediaType === 'photos' && album.photoCount === 0) return false;
                          if (mediaType === 'videos' && album.videoCount === 0) return false;
                          return true;
                        })
                        .map((album, index) => {
                          const filteredCount = mediaType === 'photos' ? album.photoCount : 
                                              mediaType === 'videos' ? album.videoCount : 
                                              album.photoCount + album.videoCount;
                          
                          const isActive = activeAlbum?.id === album.id;
                          
                          return (
                            <div
                              key={album.id}
                              onClick={() => handleSelectAlbum(album)}
                              className={`group cursor-pointer rounded-xl border-2 transition-all duration-300 transform hover:scale-105 ${
                                isActive 
                                  ? 'border-amber-500 bg-gradient-to-br from-amber-50 to-orange-100 shadow-lg ring-2 ring-amber-200' 
                                  : 'border-gray-200 bg-white hover:border-amber-300 hover:shadow-lg'
                              }`}
                              style={{ 
                                animationDelay: `${index * 50}ms`,
                                animation: 'fadeInUp 0.5s ease-out forwards'
                              }}
                            >
                              <div className="p-5">
                                {/* Icon and Title */}
                                <div className="flex items-center gap-3 mb-4">
                                  <div className={`p-3 rounded-xl transition-all duration-300 ${
                                    isActive 
                                      ? 'bg-amber-600 shadow-lg' 
                                      : 'bg-gray-100 group-hover:bg-amber-100'
                                  }`}>
                                    <HiCollection className={`w-6 h-6 transition-colors ${
                                      isActive ? 'text-white' : 'text-gray-600 group-hover:text-amber-600'
                                    }`} />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <h4 className={`font-semibold text-base transition-colors truncate ${
                                      isActive ? 'text-amber-900' : 'text-gray-900 group-hover:text-amber-700'
                                    }`} title={album.title}>
                                      {album.title}
                                    </h4>
                                  </div>
                                </div>
                                
                                {/* Stats */}
                                <div className="space-y-2">
                                  <div className={`text-2xl font-bold transition-colors ${
                                    isActive ? 'text-amber-800' : 'text-gray-800'
                                  }`}>
                                    {filteredCount}
                                  </div>
                                  <div className="flex items-center gap-4 text-sm">
                                    {album.photoCount > 0 && (
                                      <div className="flex items-center gap-1">
                                        <HiPhotograph className="w-4 h-4 text-green-500" />
                                        <span className="text-gray-600 font-medium">{album.photoCount}</span>
                                      </div>
                                    )}
                                    {album.videoCount > 0 && (
                                      <div className="flex items-center gap-1">
                                        <HiVideoCamera className="w-4 h-4 text-purple-500" />
                                        <span className="text-gray-600 font-medium">{album.videoCount}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                
                                {/* Active indicator */}
                                {isActive && (
                                  <div className="mt-4 flex items-center gap-2 text-amber-700">
                                    <HiCheck className="w-4 h-4" />
                                    <span className="text-sm font-medium">Currently viewing</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>

                    {/* Empty State */}
                    {albums.length === 0 && (
                      <div className="text-center py-12">
                        <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-6">
                          <HiCollection className="w-12 h-12 text-gray-400" />
                        </div>
                        <h4 className="text-lg font-semibold text-gray-900 mb-2">No albums yet</h4>
                        <p className="text-gray-600 max-w-sm mx-auto">
                          Albums will appear here once they are created to help you organize your photos and videos into meaningful collections.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tags Section - Only show when tags is active */}
              {activeSection === 'tags' && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  {/* Header */}
                  <div className="px-6 py-4 bg-gradient-to-r from-green-50 to-emerald-50 border-b border-gray-100">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-green-100 rounded-lg">
                          <HiTag className="w-6 h-6 text-green-600" />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900">Tags</h3>
                          <p className="text-sm text-gray-600">
                            Filter and organize by content labels
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setShowTagManagement(true)}
                        className="group px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all duration-200 flex items-center gap-2 text-sm font-medium shadow-sm hover:shadow-md transform hover:scale-105"
                      >
                        <HiCog className="w-4 h-4 transition-transform group-hover:rotate-180" />
                        Manage Tags
                      </button>
                    </div>
                  </div>
                  
                  {/* Content */}
                  <div className="p-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                      {/* All Tags Card */}
                      <div
                        onClick={() => handleSelectTag(null)}
                        className={`group cursor-pointer rounded-xl border-2 transition-all duration-300 transform hover:scale-105 ${
                          !activeTag 
                            ? 'border-green-500 bg-gradient-to-br from-green-50 to-emerald-100 shadow-lg ring-2 ring-green-200' 
                            : 'border-gray-200 bg-white hover:border-green-300 hover:shadow-lg'
                        }`}
                      >
                        <div className="p-4">
                          {/* Icon and Title */}
                          <div className="flex items-center gap-3 mb-3">
                            <div className={`p-2 rounded-lg transition-all duration-300 ${
                              !activeTag 
                                ? 'bg-green-600 shadow-lg' 
                                : 'bg-gray-100 group-hover:bg-green-100'
                            }`}>
                              <HiTag className={`w-5 h-5 transition-colors ${
                                !activeTag ? 'text-white' : 'text-gray-600 group-hover:text-green-600'
                              }`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className={`font-semibold text-sm transition-colors ${
                                !activeTag ? 'text-green-900' : 'text-gray-900 group-hover:text-green-700'
                              }`}>
                                All Tags
                              </h4>
                            </div>
                          </div>
                          
                          {/* Stats */}
                          <div className="space-y-1">
                            <div className={`text-xl font-bold transition-colors ${
                              !activeTag ? 'text-green-800' : 'text-gray-800'
                            }`}>
                              {tags.length}
                            </div>
                            <div className="text-xs text-gray-600">
                              Available tags
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Tag Cards */}
                      {tags.map((tag, index) => {
                        const isActive = activeTag === tag.name;
                        
                        return (
                          <div
                            key={tag.id}
                            onClick={() => handleSelectTag(tag.name)}
                            className={`group cursor-pointer rounded-xl border-2 transition-all duration-300 transform hover:scale-105 ${
                              isActive 
                                ? 'border-green-500 bg-gradient-to-br from-green-50 to-emerald-100 shadow-lg ring-2 ring-green-200' 
                                : 'border-gray-200 bg-white hover:border-green-300 hover:shadow-lg'
                            }`}
                            style={{ 
                              animationDelay: `${index * 30}ms`,
                              animation: 'fadeInUp 0.4s ease-out forwards'
                            }}
                          >
                            <div className="p-4">
                              {/* Icon and Title */}
                              <div className="flex items-center gap-3 mb-3">
                                <div className={`relative ${
                                  isActive ? 'text-green-600' : 'text-gray-400 group-hover:text-green-500'
                                }`}>
                                  <div className={`w-3 h-3 rounded-full transition-all ${
                                    isActive 
                                      ? 'bg-green-500 shadow-lg ring-2 ring-green-200' 
                                      : 'bg-gray-300 group-hover:bg-green-400'
                                  }`}>
                                    {isActive && (
                                      <div className="absolute inset-0 rounded-full bg-green-500 animate-ping opacity-75"></div>
                                    )}
                                  </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h4 className={`font-semibold text-sm transition-colors truncate ${
                                    isActive ? 'text-green-900' : 'text-gray-900 group-hover:text-green-700'
                                  }`} title={tag.name}>
                                    {tag.name}
                                  </h4>
                                </div>
                              </div>
                              
                              {/* Stats */}
                              <div className="space-y-2">
                                <div className={`text-xl font-bold transition-colors ${
                                  isActive ? 'text-green-800' : 'text-gray-800'
                                }`}>
                                  {tag.totalCount}
                                </div>
                                <div className="flex items-center gap-2 text-xs">
                                  {tag.photoCount > 0 && (
                                    <div className="flex items-center gap-1">
                                      <HiPhotograph className="w-3 h-3 text-green-500" />
                                      <span className="text-gray-600 font-medium">{tag.photoCount}</span>
                                    </div>
                                  )}
                                  {tag.videoCount > 0 && (
                                    <div className="flex items-center gap-1">
                                      <HiVideoCamera className="w-3 h-3 text-purple-500" />
                                      <span className="text-gray-600 font-medium">{tag.videoCount}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                              
                              {/* Active indicator */}
                              {isActive && (
                                <div className="mt-3 flex items-center gap-2 text-green-700">
                                  <HiCheck className="w-3 h-3" />
                                  <span className="text-xs font-medium">Filtering</span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Empty State */}
                    {tags.length === 0 && (
                      <div className="text-center py-12">
                        <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-6">
                          <HiTag className="w-12 h-12 text-gray-400" />
                        </div>
                        <h4 className="text-lg font-semibold text-gray-900 mb-2">No tags yet</h4>
                        <p className="text-gray-600 mb-6 max-w-sm mx-auto">
                          Start tagging your media to organize and filter your content effectively.
                        </p>
                        <button
                          onClick={() => setShowTagManagement(true)}
                          className="inline-flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium shadow-sm hover:shadow-md"
                        >
                          <HiCog className="w-5 h-5" />
                          Manage Tags
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Configuration Section - Only show when config is active */}
              {activeSection === 'config' && (
                <Configuration />
              )}
              
              {/* Uploader - Hidden for now */}
              {false && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200">
                  <Uploader onUpload={onUpload} />
                </div>
              )}
              
              {/* Main Gallery - Only show when NOT in config section */}
              {activeSection !== 'config' && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  {media.length === 0 && !loading ? (
                    <div className="text-center py-12">
                      <div className="text-gray-400 mb-4">
                        <MdPhoto className="w-16 h-16 mx-auto" />
                      </div>
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No media found</h3>
                      <p className="text-gray-600">Upload some photos or videos to get started!</p>
                    </div>
                  ) : (
                    <Gallery photos={media} selected={selected} setSelected={setSelected} onVideoClick={handleVideoClick} />
                  )}
                </div>
              )}
              
              {/* Infinite scroll loading indicator - Only show when NOT in config section */}
              {activeSection !== 'config' && loadingMore && (
                <div className="flex justify-center mt-8 py-6">
                  <div className="flex items-center gap-3 text-gray-600">
                    <BiLoaderAlt className="w-6 h-6 animate-spin" />
                    <span className="font-medium">Loading more content...</span>
                  </div>
                </div>
              )}
              
              {/* Show item count when there's content - Only show when NOT in config section */}
              {activeSection !== 'config' && media.length > ITEMS_PER_PAGE && !loadingMore && (
                <div className="text-center mt-6 py-3 text-sm text-gray-500">
                  Showing {media.length} of {totalCounts.photos + totalCounts.videos} items
                </div>
              )}
              
              {/* Debug: Manual load more button (remove this later) - Only show when NOT in config section */}
              {activeSection !== 'config' && hasMore && (
                <div className="text-center mt-4">
                  <button
                    onClick={() => loadMore()}
                    disabled={loadingMore}
                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded text-sm hover:bg-gray-300 disabled:opacity-50"
                  >
                    Debug: Manual Load More
                  </button>
                </div>
              )}
              
              {/* No more items message - Only show when NOT in config section */}
              {activeSection !== 'config' && !hasMore && media.length > 0 && !loadingMore && (
                <div className="text-center mt-8 py-6 bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl border border-gray-200">
                  <HiCheck className="w-8 h-8 text-green-500 mx-auto mb-2" />
                  <p className="text-gray-600 font-medium">You've reached the end!</p>
                  <p className="text-gray-500 text-sm">Showing all {media.length} items.</p>
                </div>
              )}
              
              {/* No more items message - Only show when NOT in config section */}
              {activeSection !== 'config' && !hasMore && media.length > 0 && (
                <div className="text-center mt-8 py-6 bg-gray-50 rounded-xl border border-gray-200">
                  <HiCheck className="w-8 h-8 text-green-500 mx-auto mb-2" />
                  <p className="text-gray-600 font-medium">You've reached the end!</p>
                  <p className="text-gray-500 text-sm">Showing all {media.length} items.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* Video Player */}
      <VideoPlayer
        video={currentVideo}
        videos={videos}
        isOpen={isVideoPlayerOpen}
        onClose={handleVideoPlayerClose}
        onPrevious={handlePreviousVideo}
        onNext={handleNextVideo}
      />
      
      {/* Tag Modal */}
      <TagModal
        isOpen={isTagModalOpen}
        onClose={() => setIsTagModalOpen(false)}
        onApplyTag={handleApplyTag}
        selectedCount={selected.size}
      />
      
      {/* Untag Modal */}
      <UntagModal
        isOpen={isUntagModalOpen}
        onClose={() => setIsUntagModalOpen(false)}
        onRemoveTag={handleRemoveTag}
        selectedCount={selected.size}
        selectedMedia={selectedMedia}
      />
    </div>
  )
}
