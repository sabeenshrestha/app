'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HiPhotograph, HiVideoCamera, HiRefresh, HiCheck, HiCog, HiCollection, HiTag, HiX, HiPlus } from 'react-icons/hi'
import { BiLoaderAlt } from 'react-icons/bi'
import { MdPhoto, MdMovie } from 'react-icons/md'
import AlbumSidebar from '@/components/AlbumSidebar'
import Toolbar from '@/components/Toolbar'
import Gallery from '@/components/Gallery'
import MediaViewer from '@/components/MediaViewer'
import TagModal from '@/components/TagModal'
import UntagModal from '@/components/UntagModal'
import TagManagement from '@/components/TagManagement'
import Configuration from '@/components/Configuration'

const ITEMS_PER_PAGE = 20

function createThrottle<T extends (...args: any[]) => void>(fn: T, delay: number) {
  let timeoutId: ReturnType<typeof setTimeout> | null = null
  let lastRun = 0

  return (...args: Parameters<T>) => {
    const now = Date.now()
    const remaining = delay - (now - lastRun)

    if (remaining <= 0) {
      if (timeoutId) {
        clearTimeout(timeoutId)
        timeoutId = null
      }
      lastRun = now
      fn(...args)
    } else {
      if (timeoutId) {
        clearTimeout(timeoutId)
      }
      timeoutId = setTimeout(() => {
        lastRun = Date.now()
        fn(...args)
      }, remaining)
    }
  }
}

export default function Page() {
  const [mediaType, setMediaType] = useState<'photos' | 'videos'>('photos')
  const [currentMedia, setCurrentMedia] = useState<any | null>(null)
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
  const [isMediaViewerOpen, setIsMediaViewerOpen] = useState(false)
  const [isTagModalOpen, setIsTagModalOpen] = useState(false)
  const [isUntagModalOpen, setIsUntagModalOpen] = useState(false)
  const [showTagManagement, setShowTagManagement] = useState(false)
  const [activeSection, setActiveSection] = useState<'albums' | 'tags' | 'config'>('albums')
  const [videoSizeSort, setVideoSizeSort] = useState<'' | 'asc' | 'desc'>('')

  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const mediaRef = useRef<any[]>([])
  const offsetRef = useRef(0)
  const loadingRef = useRef(false)
  const loadingMoreRef = useRef(false)
  const hasMoreRef = useRef(true)
  const refreshRef = useRef<null | ((append?: boolean) => Promise<void>)>(null)

  useEffect(() => {
    mediaRef.current = media
  }, [media])

  useEffect(() => {
    offsetRef.current = currentOffset
  }, [currentOffset])

  useEffect(() => {
    loadingRef.current = loading
  }, [loading])

  useEffect(() => {
    loadingMoreRef.current = loadingMore
  }, [loadingMore])

  useEffect(() => {
    hasMoreRef.current = hasMore
  }, [hasMore])

  const selectedMedia = useMemo(
    () => media.filter(item => selected.has(item.id)),
    [media, selected]
  )

  const selectedCount = selected.size
  const totalVisibleCount = media.length
  const photoAlbums = useMemo(() => albums.filter(album => album.photoCount > 0), [albums])
  const videoAlbums = useMemo(() => albums.filter(album => album.videoCount > 0), [albums])

  const libraryDescription = useMemo(() => {
    const mediaLabel = mediaType === 'videos' ? 'Videos' : 'Photos'
    if (activeAlbum) {
      return `${mediaLabel} from ${activeAlbum.title} album`
    }
    if (activeTag) {
      return `${mediaLabel} tagged with "${activeTag}"`
    }
    if (filterTag) {
      return `${mediaLabel} matching "${filterTag}"`
    }
    return `All ${mediaType} in your collection`
  }, [mediaType, activeAlbum, activeTag, filterTag])

  const emptyStateMessage = useMemo(() => {
    const noun = mediaType === 'videos' ? 'videos' : 'photos'
    if (filterTag) {
      return `No ${noun} found for "${filterTag}".`
    }
    if (activeTag) {
      return `No ${noun} tagged with "${activeTag}".`
    }
    if (activeAlbum) {
      return `No ${noun} in this album.`
    }
    return `Upload some ${noun} to get started!`
  }, [mediaType, activeAlbum, activeTag, filterTag])

  const reloadTags = useCallback(async () => {
    try {
      const response = await fetch('/api/tags')
      if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
        setTags(await response.json())
      }
    } catch (error) {
      console.error('Failed to load tags:', error)
    }
  }, [])

  const reloadAlbums = useCallback(async () => {
    try {
      const response = await fetch('/api/albums/stats')
      if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
        setAlbums(await response.json())
      }
    } catch (error) {
      console.error('Failed to load albums:', error)
    }
  }, [])

  const refresh = useCallback(
    async (append = false) => {
      if (append) {
        if (loadingRef.current || loadingMoreRef.current || !hasMoreRef.current) return
        setLoadingMore(true)
        loadingMoreRef.current = true
      } else {
        setLoading(true)
        loadingRef.current = true
        setHasMore(true)
        hasMoreRef.current = true
        offsetRef.current = 0
        setCurrentOffset(0)
        setMedia([])
        mediaRef.current = []
      }

      const offset = append ? offsetRef.current : 0
      let allMedia: any[] = append ? [...mediaRef.current] : []

      try {
        if (!append) {
          const statsParams =
            filterTag || activeTag || activeAlbum?.id
              ? new URLSearchParams({
                  ...(filterTag && { tag: filterTag }),
                  ...(activeTag && { tag: activeTag }),
                  ...(activeAlbum?.id && { album_id: String(activeAlbum.id) })
                }).toString()
              : ''
          const statsUrl = statsParams ? `/api/stats?${statsParams}` : '/api/stats'
          const statsResponse = await fetch(statsUrl)
          if (statsResponse.ok && statsResponse.headers.get('content-type')?.includes('application/json')) {
            const stats = await statsResponse.json()
            setTotalCounts({
              photos: stats.photos ?? 0,
              videos: stats.videos ?? 0
            })
          } else {
            window.location.href = '/login'
            return
          }
        }

        let hasMorePhotos = false
        let hasMoreVideos = false

        if (mediaType === 'photos') {
          const photoParams = new URLSearchParams({
            limit: String(ITEMS_PER_PAGE),
            offset: String(offset),
            ...(filterTag && { tag: filterTag }),
            ...(activeTag && { tag: activeTag }),
            ...(activeAlbum?.id && { album_id: String(activeAlbum.id) })
          })
          const photoResponse = await fetch(`/api/photos?${photoParams.toString()}`)
          if (photoResponse.ok && photoResponse.headers.get('content-type')?.includes('application/json')) {
            const photos = await photoResponse.json()
            const newPhotos = photos.map((p: any) => ({ ...p, type: 'photo' }))
            allMedia = append ? [...allMedia, ...newPhotos] : newPhotos
            hasMorePhotos = newPhotos.length === ITEMS_PER_PAGE
          } else {
            window.location.href = '/login'
            return
          }
        }

        if (mediaType === 'videos') {
          const videoParams = new URLSearchParams({
            limit: String(ITEMS_PER_PAGE),
            offset: String(offset),
            includeStreamUrls: 'false'
          })
          if (filterTag) videoParams.set('tag', filterTag)
          if (activeTag) videoParams.set('tag', activeTag)
          if (activeAlbum?.id) videoParams.set('albumId', String(activeAlbum.id))
          if (videoSizeSort) {
            videoParams.set('sort', 'size')
            videoParams.set('order', videoSizeSort)
          }

          const videoResponse = await fetch(`/api/videos?${videoParams.toString()}`)
          if (videoResponse.ok && videoResponse.headers.get('content-type')?.includes('application/json')) {
            const videos = await videoResponse.json()
            const newVideos = videos.map((v: any) => ({ ...v, type: 'video' }))
            allMedia = append ? [...allMedia, ...newVideos] : newVideos
            hasMoreVideos = newVideos.length === ITEMS_PER_PAGE
          } else {
            window.location.href = '/login'
            return
          }
        }

        const hasMoreForType = mediaType === 'videos' ? hasMoreVideos : hasMorePhotos
        setHasMore(hasMoreForType)
        hasMoreRef.current = hasMoreForType

        setMedia(allMedia)
        mediaRef.current = allMedia

        if (hasMoreForType) {
          const nextOffset = offset + ITEMS_PER_PAGE
          offsetRef.current = nextOffset
          setCurrentOffset(nextOffset)
        } else {
          offsetRef.current = allMedia.length
          setCurrentOffset(allMedia.length)
        }
      } catch (error) {
        console.error('Failed to refresh media:', error)
      } finally {
        setLoading(false)
        loadingRef.current = false
        setLoadingMore(false)
        loadingMoreRef.current = false
      }
    },
  [activeAlbum, activeTag, filterTag, mediaType, videoSizeSort]
  )

  refreshRef.current = refresh

  useEffect(() => {
    let isMounted = true

    const bootstrap = async () => {
      try {
        await reloadTags()
        if (!isMounted) return
        await reloadAlbums()
        if (!isMounted) return
        await refreshRef.current?.(false)
      } catch (error) {
        console.error('Failed to bootstrap data:', error)
      }
    }

    bootstrap()

    return () => {
      isMounted = false
    }
  }, [reloadTags, reloadAlbums])

  useEffect(() => {
    refresh()
  }, [refresh])

  const handleScroll = useCallback(() => {
    if (loadingRef.current || loadingMoreRef.current || !hasMoreRef.current) return

    const container = scrollContainerRef.current
    const scrollTop = container ? container.scrollTop : window.scrollY
    const scrollHeight = container ? container.scrollHeight : document.documentElement.scrollHeight
    const clientHeight = container ? container.clientHeight : window.innerHeight

    if (scrollHeight - (scrollTop + clientHeight) < 400) {
      refresh(true)
    }
  }, [refresh])

  useEffect(() => {
    const container = scrollContainerRef.current
    const throttled = createThrottle(handleScroll, 200)

    if (container) {
      container.addEventListener('scroll', throttled)
    } else {
      window.addEventListener('scroll', throttled)
    }

    return () => {
      if (container) {
        container.removeEventListener('scroll', throttled)
      } else {
        window.removeEventListener('scroll', throttled)
      }
    }
  }, [handleScroll])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        e.preventDefault()
        setSelected(new Set(media.map(item => item.id)))
      }
      if (e.key === 'Escape') {
        setSelected(new Set())
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [media])

  const handleSelectAlbum = (album: any | null) => {
    let nextAlbum = album
    if (album && activeAlbum?.id === album.id) {
      nextAlbum = null
    }
    setActiveAlbum(nextAlbum)
    setActiveTag(null)
    setFilterTag('')
    setActiveSection('albums')
  }

  const handleSelectTag = (tagName: string | null) => {
    setActiveTag(tagName)
    setActiveAlbum(null)
    setFilterTag('')
    setActiveSection('tags')
  }

  const handleMediaClick = (mediaItem: any) => {
    setCurrentMedia(mediaItem)
    setIsMediaViewerOpen(true)
  }

  const handleMediaViewerClose = () => {
    setIsMediaViewerOpen(false)
    setCurrentMedia(null)
  }

  const handleMediaChange = (mediaItem: any) => {
    setCurrentMedia(mediaItem)
  }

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

      await reloadTags()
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

      await reloadTags()
      await refresh()
      setSelected(new Set())
    } catch (error) {
      console.error('Failed to remove tag:', error)
      throw error
    }
  }

  const onAddToAlbum = async (albumId: number) => {
    if (selected.size === 0) return
    await fetch('/api/albums', {
      method: 'PUT',
      body: JSON.stringify({ albumId, photoIds: Array.from(selected) })
    })
    setSelected(new Set())
    await reloadAlbums()
    await refresh()
  }

  const onDelete = async () => {
    if (selected.size === 0) return

    const selectedPhotos = media
      .filter(item => selected.has(item.id) && item.type === 'photo')
      .map(item => item.id)
    const selectedVideos = media
      .filter(item => selected.has(item.id) && item.type === 'video')
      .map(item => item.id)

    if (selectedPhotos.length > 0) {
      await fetch('/api/photos', {
        method: 'DELETE',
        body: JSON.stringify(selectedPhotos)
      })
    }

    if (selectedVideos.length > 0) {
      await fetch('/api/videos', {
        method: 'DELETE',
        body: JSON.stringify(selectedVideos)
      })
    }

    setSelected(new Set())
    await reloadAlbums()
    await refresh()
  }

  const onSelectNone = () => setSelected(new Set())

  const onSelectAll = () => setSelected(new Set(media.map(item => item.id)))

  const handleCreateAlbum = async (title: string) => {
    if (!title.trim()) return
    await fetch(`/api/albums?title=${encodeURIComponent(title.trim())}`, { method: 'POST' })
    await reloadAlbums()
  }

  const handleCloseTagManagement = async () => {
    setShowTagManagement(false)
    await reloadTags()
  }

  const PhotoAlbumToolbar = () => {
    if (mediaType !== 'photos') return null

    if (photoAlbums.length === 0) {
      const handleCreateClick = () => {
        const title = prompt('Enter album name:')
        if (title && title.trim()) {
          handleCreateAlbum(title.trim())
        }
      }

      return (
        <div className="bg-white border border-blue-100 rounded-xl p-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h4 className="text-base font-semibold text-gray-900">Photo Albums</h4>
              <p className="text-sm text-gray-600">Create albums to organize your photos into collections.</p>
            </div>
            <button
              onClick={handleCreateClick}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors text-sm font-medium"
            >
              <HiPlus className="w-4 h-4" />
              New Album
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="bg-white border border-blue-100 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-base font-semibold text-gray-900">Photo Albums</h4>
            <p className="text-sm text-gray-600">Quickly filter photos by selecting an album below.</p>
          </div>
          <div className="text-xs font-medium text-blue-700 bg-blue-50 border border-blue-100 rounded-full px-3 py-1">
            {photoAlbums.length} album{photoAlbums.length === 1 ? '' : 's'}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {photoAlbums.map(album => (
            <button
              key={album.id}
              onClick={() => handleSelectAlbum(album)}
              className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors flex items-center gap-2 ${
                activeAlbum?.id === album.id
                  ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm'
                  : 'border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:text-blue-700'
              }`}
            >
              <span className="truncate max-w-[10rem]">{album.title}</span>
              <span className="text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-100 rounded-full px-2 py-0.5">
                {album.photoCount}
              </span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  const VideoAlbumToolbar = () => {
    if (mediaType !== 'videos') return null

    if (videoAlbums.length === 0) {
      return (
        <div className="bg-white border border-purple-100 rounded-xl p-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h4 className="text-base font-semibold text-gray-900">Video Albums</h4>
              <p className="text-sm text-gray-600">Create a tag or album to organize your videos.</p>
            </div>
            <button
              onClick={() => setShowTagManagement(true)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-purple-200 text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors text-sm font-medium"
            >
              <HiCog className="w-4 h-4" />
              Manage Tags
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="bg-white border border-purple-100 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-base font-semibold text-gray-900">Video Albums</h4>
            <p className="text-sm text-gray-600">
              Quickly filter videos by selecting an album below.
            </p>
          </div>
          <div className="text-xs font-medium text-purple-700 bg-purple-50 border border-purple-100 rounded-full px-3 py-1">
            {videoAlbums.length} album{videoAlbums.length === 1 ? '' : 's'}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {videoAlbums.map(album => (
            <button
              key={album.id}
              onClick={() => handleSelectAlbum(album)}
              className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors flex items-center gap-2 ${
                activeAlbum?.id === album.id
                  ? 'border-purple-500 bg-purple-50 text-purple-700 shadow-sm'
                  : 'border-gray-200 bg-white text-gray-700 hover:border-purple-300 hover:text-purple-700'
              }`}
            >
              <span className="truncate max-w-[10rem]">{album.title}</span>
              <span className="text-xs font-semibold text-purple-600 bg-purple-50 border border-purple-100 rounded-full px-2 py-0.5">
                {album.videoCount}
              </span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="h-screen flex bg-gray-100">
        <aside className="hidden md:flex w-64 bg-white shadow-lg border-r border-gray-200 flex-col">
          <AlbumSidebar
            albums={albums}
            active={activeAlbum}
            onSelect={handleSelectAlbum}
            onCreate={handleCreateAlbum}
            mediaType={mediaType}
            tags={tags}
            activeTag={activeTag}
            onSelectTag={handleSelectTag}
            onManageTags={() => setShowTagManagement(true)}
            activeSection={activeSection}
            onSetActiveSection={setActiveSection}
          />
        </aside>

        <div className="flex-1 flex flex-col">
          <header className="bg-white shadow-sm border-b border-gray-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setMediaType('photos')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                      mediaType === 'photos'
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <HiPhotograph className="w-4 h-4" />
                    Photos ({totalCounts.photos})
                  </button>
                  <button
                    onClick={() => setMediaType('videos')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                      mediaType === 'videos'
                        ? 'border-purple-500 bg-purple-50 text-purple-700'
                        : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <HiVideoCamera className="w-4 h-4" />
                    Videos ({totalCounts.videos})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => refresh()}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 transition-colors text-sm font-medium"
                  >
                    <HiRefresh className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <button
                    onClick={() => setShowTagManagement(true)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors text-sm font-medium"
                  >
                    <HiCog className="w-4 h-4" />
                    Manage Tags
                  </button>
                </div>
              </div>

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
                selectedCount={selectedCount}
                totalCount={totalVisibleCount}
                showVideoSizeSort={mediaType === 'videos'}
                videoSizeSort={videoSizeSort}
                onVideoSizeSortChange={(order) => setVideoSizeSort(order)}
              />
            </div>
          </header>

          <main
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6"
          >
            <div className="md:hidden">
              <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <AlbumSidebar
                  albums={albums}
                  active={activeAlbum}
                  onSelect={handleSelectAlbum}
                  onCreate={handleCreateAlbum}
                  mediaType={mediaType}
                  tags={tags}
                  activeTag={activeTag}
                  onSelectTag={handleSelectTag}
                  onManageTags={() => setShowTagManagement(true)}
                  activeSection={activeSection}
                  onSetActiveSection={setActiveSection}
                />
              </div>
            </div>

            {activeSection === 'albums' && albums.length === 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="text-center py-6">
                  <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-6">
                    <HiCollection className="w-12 h-12 text-gray-400" />
                  </div>
                  <h4 className="text-lg font-semibold text-gray-900 mb-2">No albums yet</h4>
                  <p className="text-gray-600 max-w-sm mx-auto">
                    Albums will appear here once they are created to help you organize your photos and videos
                    into meaningful collections.
                  </p>
                </div>
              </div>
            )}

            {activeSection === 'albums' && (
              <>
                {mediaType === 'photos' ? <PhotoAlbumToolbar /> : <VideoAlbumToolbar />}

                <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        {activeAlbum ? activeAlbum.title : 'Your Library'}
                      </h3>
                      <p className="text-sm text-gray-600">{libraryDescription}</p>
                    </div>
                    <div className="text-sm text-gray-500">
                      Showing {media.length} {mediaType}
                    </div>
                  </div>

                  {media.length === 0 && !loading ? (
                    <div className="text-center py-12">
                      <div className="text-gray-400 mb-4">
                        {mediaType === 'videos' ? (
                          <MdMovie className="w-16 h-16 mx-auto" />
                        ) : (
                          <MdPhoto className="w-16 h-16 mx-auto" />
                        )}
                      </div>
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No media found</h3>
                      <p className="text-gray-600">{emptyStateMessage}</p>
                    </div>
                  ) : (
                    <Gallery
                      photos={media}
                      selected={selected}
                      setSelected={setSelected}
                      onVideoClick={handleMediaClick}
                    />
                  )}
                </section>

                {loadingMore && (
                  <div className="flex justify-center">
                    <div className="flex items-center gap-3 text-gray-600 bg-white px-4 py-3 rounded-lg shadow-sm border border-gray-200">
                      <BiLoaderAlt className="w-5 h-5 animate-spin" />
                      <span>Loading more {mediaType}...</span>
                    </div>
                  </div>
                )}

                {!loadingMore && !hasMore && media.length > 0 && (
                  <div className="text-center py-6 bg-white rounded-xl shadow-sm border border-gray-200">
                    <HiCheck className="w-6 h-6 text-green-500 mx-auto mb-2" />
                    <p className="text-gray-700 font-medium">You're all caught up!</p>
                    <p className="text-gray-500 text-sm">Showing all {media.length} {mediaType}.</p>
                  </div>
                )}
              </>
            )}

            {activeSection === 'tags' && (
              <section className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-6 py-4 bg-gradient-to-r from-green-50 to-emerald-50 border-b border-gray-100">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-100 rounded-lg">
                        <HiTag className="w-6 h-6 text-green-600" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">Tags</h3>
                        <p className="text-sm text-gray-600">Filter and organize by content labels</p>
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

                <div className="p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                    <div
                      onClick={() => handleSelectTag(null)}
                      className={`group cursor-pointer rounded-xl border-2 transition-all duration-300 transform hover:scale-105 ${
                        !activeTag
                          ? 'border-green-500 bg-gradient-to-br from-green-50 to-emerald-100 shadow-lg ring-2 ring-green-200'
                          : 'border-gray-200 bg-white hover:border-green-300 hover:shadow-lg'
                      }`}
                    >
                      <div className="p-4">
                        <div className="flex items-center gap-3 mb-3">
                          <div
                            className={`p-2 rounded-lg transition-all duration-300 ${
                              !activeTag ? 'bg-green-600 shadow-lg' : 'bg-gray-100 group-hover:bg-green-100'
                            }`}
                          >
                            <HiTag
                              className={`w-5 h-5 transition-colors ${
                                !activeTag ? 'text-white' : 'text-gray-600 group-hover:text-green-600'
                              }`}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4
                              className={`font-semibold text-sm transition-colors ${
                                !activeTag ? 'text-green-900' : 'text-gray-900 group-hover:text-green-700'
                              }`}
                            >
                              All Tags
                            </h4>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div
                            className={`text-xl font-bold transition-colors ${
                              !activeTag ? 'text-green-800' : 'text-gray-800'
                            }`}
                          >
                            {tags.length}
                          </div>
                          <div className="text-xs text-gray-600">Available tags</div>
                        </div>
                      </div>
                    </div>

                    {tags.map((tag, index) => {
                      const isActive = activeTag === tag.name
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
                            <div className="flex items-center gap-3 mb-3">
                              <div
                                className={`relative ${
                                  isActive ? 'text-green-600' : 'text-gray-400 group-hover:text-green-500'
                                }`}
                              >
                                <div
                                  className={`w-3 h-3 rounded-full transition-all ${
                                    isActive
                                      ? 'bg-green-500 shadow-lg ring-2 ring-green-200'
                                      : 'bg-gray-300 group-hover:bg-green-400'
                                  }`}
                                >
                                  {isActive && (
                                    <div className="absolute inset-0 rounded-full bg-green-500 animate-ping opacity-75"></div>
                                  )}
                                </div>
                              </div>
                              <div className="flex-1 min-w-0">
                                <h4
                                  className={`font-semibold text-sm transition-colors truncate ${
                                    isActive ? 'text-green-900' : 'text-gray-900 group-hover:text-green-700'
                                  }`}
                                  title={tag.name}
                                >
                                  {tag.name}
                                </h4>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <div
                                className={`text-xl font-bold transition-colors ${
                                  isActive ? 'text-green-800' : 'text-gray-800'
                                }`}
                              >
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

                            {isActive && (
                              <div className="mt-3 flex items-center gap-2 text-green-700">
                                <HiCheck className="w-3 h-3" />
                                <span className="text-xs font-medium">Filtering</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>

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
              </section>
            )}

            {activeSection === 'config' && <Configuration />}
          </main>
        </div>
      </div>

      <MediaViewer
        currentMedia={currentMedia}
        isOpen={isMediaViewerOpen}
        onClose={handleMediaViewerClose}
        onMediaChange={handleMediaChange}
        filterTag={filterTag}
        activeTag={activeTag || undefined}
        activeAlbum={activeAlbum}
        mediaType={mediaType}
      />

      <TagModal
        isOpen={isTagModalOpen}
        onClose={() => setIsTagModalOpen(false)}
        onApplyTag={handleApplyTag}
        selectedCount={selectedCount}
      />

      <UntagModal
        isOpen={isUntagModalOpen}
        onClose={() => setIsUntagModalOpen(false)}
        onRemoveTag={handleRemoveTag}
        selectedCount={selectedCount}
        selectedMedia={selectedMedia}
      />

      {showTagManagement && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center px-4">
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-xl bg-white">
            <button
              onClick={handleCloseTagManagement}
              className="absolute right-4 top-4 text-gray-500 hover:text-gray-700 transition-colors"
            >
              <HiX className="w-5 h-5" />
            </button>
            <div className="p-4 sm:p-6">
              <TagManagement />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
