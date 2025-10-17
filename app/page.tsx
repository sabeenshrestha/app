'use client'
import { useEffect, useState } from 'react'
import { HiPhotograph, HiVideoCamera, HiViewGrid, HiRefresh, HiCheck } from 'react-icons/hi'
import { BiLoaderAlt } from 'react-icons/bi'
import { MdPhoto, MdMovie, MdGridView } from 'react-icons/md'
import AlbumSidebar from '@/components/AlbumSidebar'
import Toolbar from '@/components/Toolbar'
import Uploader from '@/components/Uploader'
import Gallery from '@/components/Gallery'
import VideoPlayer from '@/components/VideoPlayer'
import TagModal from '@/components/TagModal'
import UntagModal from '@/components/UntagModal'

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

  const videos = media.filter(m => m.type === 'video')
  const selectedMedia = media.filter(item => selected.has(item.id))
  const ITEMS_PER_PAGE = 20

  const refresh = async (append = false) => {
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
        }
      }
      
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
          
          // Check if there are more videos to load
          setHasMore(videos.length === ITEMS_PER_PAGE)
        }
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
  }

  const loadMore = () => {
    if (!loadingMore && hasMore) {
      refresh(true)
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
    const a = await fetch(`/api/albums?title=${encodeURIComponent(title)}`, { method: 'POST' }).then(r=>r.json())
    // Refresh albums with stats
    const updatedAlbums = await fetch('/api/albums/stats').then(r=>r.json())
    setAlbums(updatedAlbums)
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
        />
      </div>
      
      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white shadow-sm border-b border-gray-200 p-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-semibold text-gray-900">Media Gallery</h1>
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
          </div>
          {loading && (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <BiLoaderAlt className="w-4 h-4 animate-spin" />
              Loading...
            </div>
          )}
        </div>
        
        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto bg-gray-50">
          <div className="p-6 space-y-6 max-w-full">
            {/* Toolbar */}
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
            
            {/* Uploader - Hidden for now */}
            {false && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200">
                <Uploader onUpload={onUpload} />
              </div>
            )}
            
            {/* Main Gallery */}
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
            
            {/* Load More Button */}
            {hasMore && media.length > 0 && (
              <div className="flex justify-center mt-8">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-8 py-3 rounded-xl hover:from-blue-600 hover:to-blue-700 active:from-blue-700 active:to-blue-800 transition-all duration-200 flex items-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:transform-none"
                >
                  {loadingMore ? (
                    <>
                      <BiLoaderAlt className="w-5 h-5 animate-spin" />
                      Loading more...
                    </>
                  ) : (
                    <>
                      <HiPhotograph className="w-5 h-5" />
                      Load More ({media.length} of {totalCounts.photos + totalCounts.videos})
                    </>
                  )}
                </button>
              </div>
            )}
            
            {/* No more items message */}
            {!hasMore && media.length > 0 && (
              <div className="text-center mt-8 py-6 bg-gray-50 rounded-xl border border-gray-200">
                <HiCheck className="w-8 h-8 text-green-500 mx-auto mb-2" />
                <p className="text-gray-600 font-medium">You've reached the end!</p>
                <p className="text-gray-500 text-sm">Showing all {media.length} items.</p>
              </div>
            )}
          </div>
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
