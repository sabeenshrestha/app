'use client'
import { useState, useEffect } from 'react'
import { HiCloudDownload, HiPhotograph, HiVideoCamera, HiRefresh, HiCheck, HiX } from 'react-icons/hi'
import { BiLoaderAlt } from 'react-icons/bi'
import { MdCloudSync, MdSettings, MdSync } from 'react-icons/md'
import S3Browser from './S3Browser'

interface ImportStatus {
  isImporting: boolean
  status: 'idle' | 'importing' | 'success' | 'error'
  message: string
  imported: {
    photos: number
    videos: number
  }
  thumbnailsFound?: number
}

interface ThumbnailStatus {
  isGenerating: boolean
  status: 'idle' | 'generating' | 'success' | 'error'
  message: string
  stats: {
    totalVideos: number
    videosWithThumbnails: number
    videosWithoutThumbnails: number
    thumbnailCoverage: number
  } | null
}

interface PhotoThumbnailStatus {
  isGenerating: boolean
  status: 'idle' | 'generating' | 'success' | 'error'
  message: string
  stats: {
    totalPhotos: number
    photosWithThumbnails: number
    photosWithoutThumbnails: number
    coverage: number
  } | null
}

export default function Configuration() {
  const [importStatus, setImportStatus] = useState<ImportStatus>({
    isImporting: false,
    status: 'idle',
    message: '',
    imported: { photos: 0, videos: 0 }
  })

  const [thumbnailStatus, setThumbnailStatus] = useState<ThumbnailStatus>({
    isGenerating: false,
    status: 'idle',
    message: '',
    stats: null
  })

  const [photoThumbnailStatus, setPhotoThumbnailStatus] = useState<PhotoThumbnailStatus>({
    isGenerating: false,
    status: 'idle',
    message: '',
    stats: null
  })

  // Fetch thumbnail stats on component mount
  useEffect(() => {
    fetchThumbnailStats()
    fetchPhotoThumbnailStats()
  }, [])

  const handleImportPhotos = async () => {
    setImportStatus({
      isImporting: true,
      status: 'importing',
      message: 'Scanning S3 bucket for new photos...',
      imported: { photos: 0, videos: 0 }
    })

    try {
      const response = await fetch('/api/import/photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      const result = await response.json()

      if (response.ok) {
        setImportStatus({
          isImporting: false,
          status: 'success',
          message: `Successfully imported ${result.imported} new photos`,
          imported: { photos: result.imported, videos: 0 }
        })
      } else {
        // Show detailed error message from the API
        const errorMessage = result.details ? `${result.error}: ${result.details}` : result.error || 'Failed to import photos'
        throw new Error(errorMessage)
      }
    } catch (error) {
      console.error('Photo import error:', error)
      setImportStatus({
        isImporting: false,
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to import photos',
        imported: { photos: 0, videos: 0 }
      })
    }
  }

  const handleImportVideos = async () => {
    setImportStatus({
      isImporting: true,
      status: 'importing',
      message: 'Scanning S3 bucket for new videos...',
      imported: { photos: 0, videos: 0 }
    })

    try {
      const response = await fetch('/api/import/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      const result = await response.json()

      if (response.ok) {
        setImportStatus({
          isImporting: false,
          status: 'success',
          message: `Successfully imported ${result.imported} new videos${result.thumbnailsFound ? ` (${result.thumbnailsFound} with thumbnails)` : ''}`,
          imported: { photos: 0, videos: result.imported },
          thumbnailsFound: result.thumbnailsFound
        })
      } else {
        // Show detailed error message from the API
        const errorMessage = result.details ? `${result.error}: ${result.details}` : result.error || 'Failed to import videos'
        throw new Error(errorMessage)
      }
    } catch (error) {
      console.error('Video import error:', error)
      setImportStatus({
        isImporting: false,
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to import videos',
        imported: { photos: 0, videos: 0 }
      })
    }
  }

  const handleImportBoth = async () => {
    setImportStatus({
      isImporting: true,
      status: 'importing',
      message: 'Scanning S3 bucket for new photos and videos...',
      imported: { photos: 0, videos: 0 }
    })

    try {
      const [photosResponse, videosResponse] = await Promise.all([
        fetch('/api/import/photos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        }),
        fetch('/api/import/videos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        })
      ])

      const photosResult = await photosResponse.json()
      const videosResult = await videosResponse.json()

      if (photosResponse.ok && videosResponse.ok) {
        setImportStatus({
          isImporting: false,
          status: 'success',
          message: `Successfully imported ${photosResult.imported} photos and ${videosResult.imported} videos`,
          imported: { photos: photosResult.imported, videos: videosResult.imported }
        })
      } else {
        throw new Error('Failed to import some content')
      }
    } catch (error) {
      setImportStatus({
        isImporting: false,
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to import content',
        imported: { photos: 0, videos: 0 }
      })
    }
  }

  const resetStatus = () => {
    setImportStatus({
      isImporting: false,
      status: 'idle',
      message: '',
      imported: { photos: 0, videos: 0 }
    })
    setThumbnailStatus({
      isGenerating: false,
      status: 'idle',
      message: '',
      stats: null
    })
    setPhotoThumbnailStatus({
      isGenerating: false,
      status: 'idle',
      message: '',
      stats: null
    })
  }

  const fetchThumbnailStats = async () => {
    try {
      const response = await fetch('/api/videos/thumbnails')
      if (response.ok) {
        const stats = await response.json()
        setThumbnailStatus(prev => ({ ...prev, stats }))
      }
    } catch (error) {
      console.error('Failed to fetch thumbnail stats:', error)
    }
  }

  const handleGenerateThumbnails = async () => {
    setThumbnailStatus({
      isGenerating: true,
      status: 'generating',
      message: 'Generating video thumbnails... This may take a while.',
      stats: thumbnailStatus.stats
    })

    try {
      const response = await fetch('/api/videos/thumbnails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      const result = await response.json()

      if (response.ok) {
        setThumbnailStatus({
          isGenerating: false,
          status: 'success',
          message: `Successfully generated thumbnails for ${result.processed} videos${result.errors > 0 ? ` (${result.errors} errors)` : ''}`,
          stats: thumbnailStatus.stats
        })
        // Refresh stats
        await fetchThumbnailStats()
      } else {
        throw new Error(result.details || result.error || 'Failed to generate thumbnails')
      }
    } catch (error) {
      console.error('Thumbnail generation error:', error)
      setThumbnailStatus({
        isGenerating: false,
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to generate thumbnails',
        stats: thumbnailStatus.stats
      })
    }
  }

  const fetchPhotoThumbnailStats = async () => {
    try {
      const response = await fetch('/api/photos/thumbnails')
      if (response.ok) {
        const stats = await response.json()
        setPhotoThumbnailStatus(prev => ({ ...prev, stats }))
      }
    } catch (error) {
      console.error('Failed to fetch photo thumbnail stats:', error)
    }
  }

  const handleGeneratePhotoThumbnails = async () => {
    setPhotoThumbnailStatus({
      isGenerating: true,
      status: 'generating',
      message: 'Generating photo thumbnails...',
      stats: photoThumbnailStatus.stats
    })

    try {
      const response = await fetch('/api/photos/thumbnails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      const result = await response.json()

      if (response.ok && result.success) {
        setPhotoThumbnailStatus({
          isGenerating: false,
          status: 'success',
          message: `Successfully generated thumbnails for ${result.processed} photos${result.errors > 0 ? ` (${result.errors} errors)` : ''}`,
          stats: photoThumbnailStatus.stats
        })
        // Refresh stats
        await fetchPhotoThumbnailStats()
      } else {
        throw new Error(result.details || result.error || 'Failed to generate photo thumbnails')
      }
    } catch (error) {
      console.error('Photo thumbnail generation error:', error)
      setPhotoThumbnailStatus({
        isGenerating: false,
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to generate photo thumbnails',
        stats: photoThumbnailStatus.stats
      })
    }
  }

  const handleCreateAlbumsFromFolders = async () => {
    setImportStatus({
      isImporting: true,
      status: 'importing',
      message: 'Creating albums from existing folder structure...',
      imported: { photos: 0, videos: 0 }
    })

    try {
      const response = await fetch('/api/albums/create-from-folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      const result = await response.json()

      if (response.ok) {
        setImportStatus({
          isImporting: false,
          status: 'success',
          message: `Successfully created albums from folders. ${result.results.createdAlbums} albums created, ${result.results.associatedFiles} files associated.`,
          imported: { photos: 0, videos: 0 }
        })
      } else {
        const errorMessage = result.details ? `${result.error}: ${result.details}` : result.error || 'Failed to create albums from folders'
        throw new Error(errorMessage)
      }
    } catch (error) {
      console.error('Create albums from folders error:', error)
      setImportStatus({
        isImporting: false,
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to create albums from folders',
        imported: { photos: 0, videos: 0 }
      })
    }
  }

  const handleSyncWithS3 = async () => {
    setImportStatus({
      isImporting: true,
      status: 'importing',
      message: 'Syncing database with S3... Checking for deleted files...',
      imported: { photos: 0, videos: 0 }
    })

    try {
      const response = await fetch('/api/sync/s3-database', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      const result = await response.json()

      if (response.ok) {
        const { deletedPhotos, deletedVideos, cleanedAlbums, processedFiles } = result.results
        setImportStatus({
          isImporting: false,
          status: 'success',
          message: `Sync completed! Processed ${processedFiles} files. Removed ${deletedPhotos} photos, ${deletedVideos} videos, and ${cleanedAlbums} empty albums.`,
          imported: { photos: 0, videos: 0 }
        })
      } else {
        const errorMessage = result.details ? `${result.error}: ${result.details}` : result.error || 'Failed to sync with S3'
        throw new Error(errorMessage)
      }
    } catch (error) {
      console.error('S3 sync error:', error)
      setImportStatus({
        isImporting: false,
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to sync with S3',
        imported: { photos: 0, videos: 0 }
      })
    }
  }

  return (
    <div className="space-y-6">
      {/* Import from S3 Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-purple-50 to-indigo-50 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg">
              <MdCloudSync className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Import from S3</h3>
              <p className="text-sm text-gray-600">
                Import new photos and videos from your S3 bucket
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Status Display */}
          {importStatus.status !== 'idle' && (
            <div className={`p-4 rounded-xl border-2 ${
              importStatus.status === 'importing' ? 'bg-blue-50 border-blue-200' :
              importStatus.status === 'success' ? 'bg-green-50 border-green-200' :
              'bg-red-50 border-red-200'
            }`}>
              <div className="flex items-center gap-3">
                {importStatus.status === 'importing' && (
                  <BiLoaderAlt className="w-5 h-5 text-blue-600 animate-spin" />
                )}
                {importStatus.status === 'success' && (
                  <HiCheck className="w-5 h-5 text-green-600" />
                )}
                {importStatus.status === 'error' && (
                  <HiX className="w-5 h-5 text-red-600" />
                )}
                <div className="flex-1">
                  <p className={`font-medium ${
                    importStatus.status === 'importing' ? 'text-blue-900' :
                    importStatus.status === 'success' ? 'text-green-900' :
                    'text-red-900'
                  }`}>
                    {importStatus.message}
                  </p>
                  {importStatus.status === 'success' && (importStatus.imported.photos > 0 || importStatus.imported.videos > 0) && (
                    <div className="flex items-center gap-4 mt-2 text-sm">
                      {importStatus.imported.photos > 0 && (
                        <div className="flex items-center gap-1 text-green-700">
                          <HiPhotograph className="w-4 h-4" />
                          <span>{importStatus.imported.photos} photos</span>
                        </div>
                      )}
                      {importStatus.imported.videos > 0 && (
                        <div className="flex items-center gap-1 text-green-700">
                          <HiVideoCamera className="w-4 h-4" />
                          <span>{importStatus.imported.videos} videos</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {!importStatus.isImporting && (
                  <button
                    onClick={resetStatus}
                    className="p-1 hover:bg-gray-200 rounded transition-colors"
                  >
                    <HiX className="w-4 h-4 text-gray-500" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Import Options */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
            {/* Import Photos */}
            <button
              onClick={handleImportPhotos}
              disabled={importStatus.isImporting}
              className="group p-6 bg-gradient-to-br from-green-50 to-emerald-100 border-2 border-green-200 rounded-xl hover:from-green-100 hover:to-emerald-200 hover:border-green-300 transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <div className="flex flex-col items-center gap-4">
                <div className="p-3 bg-green-600 rounded-xl shadow-lg group-hover:shadow-xl transition-shadow">
                  <HiPhotograph className="w-8 h-8 text-white" />
                </div>
                <div className="text-center">
                  <h4 className="font-semibold text-green-900 mb-1">Import Photos</h4>
                  <p className="text-sm text-green-700">
                    Scan and import new photos from S3
                  </p>
                </div>
                {importStatus.isImporting && (
                  <BiLoaderAlt className="w-5 h-5 text-green-600 animate-spin" />
                )}
              </div>
            </button>

            {/* Import Videos */}
            <button
              onClick={handleImportVideos}
              disabled={importStatus.isImporting}
              className="group p-6 bg-gradient-to-br from-purple-50 to-violet-100 border-2 border-purple-200 rounded-xl hover:from-purple-100 hover:to-violet-200 hover:border-purple-300 transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <div className="flex flex-col items-center gap-4">
                <div className="p-3 bg-purple-600 rounded-xl shadow-lg group-hover:shadow-xl transition-shadow">
                  <HiVideoCamera className="w-8 h-8 text-white" />
                </div>
                <div className="text-center">
                  <h4 className="font-semibold text-purple-900 mb-1">Import Videos</h4>
                  <p className="text-sm text-purple-700">
                    Scan and import new videos from S3
                  </p>
                </div>
                {importStatus.isImporting && (
                  <BiLoaderAlt className="w-5 h-5 text-purple-600 animate-spin" />
                )}
              </div>
            </button>

            {/* Import Both */}
            <button
              onClick={handleImportBoth}
              disabled={importStatus.isImporting}
              className="group p-6 bg-gradient-to-br from-blue-50 to-indigo-100 border-2 border-blue-200 rounded-xl hover:from-blue-100 hover:to-indigo-200 hover:border-blue-300 transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <div className="flex flex-col items-center gap-4">
                <div className="p-3 bg-blue-600 rounded-xl shadow-lg group-hover:shadow-xl transition-shadow">
                  <HiCloudDownload className="w-8 h-8 text-white" />
                </div>
                <div className="text-center">
                  <h4 className="font-semibold text-blue-900 mb-1">Import All</h4>
                  <p className="text-sm text-blue-700">
                    Import both photos and videos
                  </p>
                </div>
                {importStatus.isImporting && (
                  <BiLoaderAlt className="w-5 h-5 text-blue-600 animate-spin" />
                )}
              </div>
            </button>

            {/* Create Albums from Folders */}
            <button
              onClick={handleCreateAlbumsFromFolders}
              disabled={importStatus.isImporting}
              className="group p-6 bg-gradient-to-br from-amber-50 to-orange-100 border-2 border-amber-200 rounded-xl hover:from-amber-100 hover:to-orange-200 hover:border-amber-300 transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <div className="flex flex-col items-center gap-4">
                <div className="p-3 bg-amber-600 rounded-xl shadow-lg group-hover:shadow-xl transition-shadow">
                  <HiRefresh className="w-8 h-8 text-white" />
                </div>
                <div className="text-center">
                  <h4 className="font-semibold text-amber-900 mb-1">Create Albums</h4>
                  <p className="text-sm text-amber-700">
                    Create albums from existing folders
                  </p>
                </div>
                {importStatus.isImporting && (
                  <BiLoaderAlt className="w-5 h-5 text-amber-600 animate-spin" />
                )}
              </div>
            </button>

            {/* Sync with S3 */}
            <button
              onClick={handleSyncWithS3}
              disabled={importStatus.isImporting}
              className="group p-6 bg-gradient-to-br from-red-50 to-pink-100 border-2 border-red-200 rounded-xl hover:from-red-100 hover:to-pink-200 hover:border-red-300 transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <div className="flex flex-col items-center gap-4">
                <div className="p-3 bg-red-600 rounded-xl shadow-lg group-hover:shadow-xl transition-shadow">
                  <MdSync className="w-8 h-8 text-white" />
                </div>
                <div className="text-center">
                  <h4 className="font-semibold text-red-900 mb-1">Sync Database</h4>
                  <p className="text-sm text-red-700">
                    Remove deleted files from database
                  </p>
                </div>
                {importStatus.isImporting && (
                  <BiLoaderAlt className="w-5 h-5 text-red-600 animate-spin" />
                )}
              </div>
            </button>
          </div>

          {/* Important Note */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <MdSettings className="w-5 h-5 text-amber-600 mt-0.5" />
              <div>
                <h4 className="font-medium text-amber-900 mb-1">Import & Sync Behavior</h4>
                <div className="text-sm text-amber-800 space-y-2">
                  <p>
                    <strong>Import:</strong> Only new files not already in the database will be imported. Albums are automatically created based on S3 folder structure.
                  </p>
                  <p>
                    <strong>Sync:</strong> Removes files from the database that no longer exist in S3. Use this after deleting files/folders from S3 to keep your database in sync.
                  </p>
                  <p>
                    Files are checked by their S3 key/path to avoid duplicates and maintain data integrity.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Video Thumbnail Generation Section */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-purple-100 rounded-lg">
              <HiVideoCamera className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">Video Thumbnail Management</h3>
              <p className="text-gray-600">Generate thumbnails for videos to improve browsing experience</p>
            </div>
          </div>

          {/* Thumbnail Stats */}
          {thumbnailStatus.stats && (
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <h4 className="font-medium text-gray-900 mb-3">Current Statistics</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {thumbnailStatus.stats.totalVideos}
                  </div>
                  <div className="text-sm text-gray-600">Total Videos</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {thumbnailStatus.stats.videosWithThumbnails}
                  </div>
                  <div className="text-sm text-gray-600">With Thumbnails</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">
                    {thumbnailStatus.stats.videosWithoutThumbnails}
                  </div>
                  <div className="text-sm text-gray-600">Missing Thumbnails</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {thumbnailStatus.stats.thumbnailCoverage}%
                  </div>
                  <div className="text-sm text-gray-600">Coverage</div>
                </div>
              </div>
            </div>
          )}

          {/* Status Messages */}
          {thumbnailStatus.status !== 'idle' && (
            <div className={`p-4 rounded-lg mb-6 ${
              thumbnailStatus.status === 'success' ? 'bg-green-50 border border-green-200' :
              thumbnailStatus.status === 'error' ? 'bg-red-50 border border-red-200' :
              'bg-blue-50 border border-blue-200'
            }`}>
              <div className="flex items-center gap-3">
                {thumbnailStatus.status === 'generating' && (
                  <BiLoaderAlt className="w-5 h-5 text-blue-600 animate-spin" />
                )}
                {thumbnailStatus.status === 'success' && (
                  <HiCheck className="w-5 h-5 text-green-600" />
                )}
                {thumbnailStatus.status === 'error' && (
                  <HiX className="w-5 h-5 text-red-600" />
                )}
                <p className={`font-medium ${
                  thumbnailStatus.status === 'success' ? 'text-green-800' :
                  thumbnailStatus.status === 'error' ? 'text-red-800' :
                  'text-blue-800'
                }`}>
                  {thumbnailStatus.message}
                </p>
                {thumbnailStatus.status !== 'generating' && (
                  <button
                    onClick={resetStatus}
                    className="ml-auto p-1 hover:bg-gray-200 rounded transition-colors"
                  >
                    <HiX className="w-4 h-4 text-gray-500" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Generate Thumbnails Button */}
          <div className="flex justify-center">
            <button
              onClick={handleGenerateThumbnails}
              disabled={thumbnailStatus.isGenerating || (thumbnailStatus.stats?.videosWithoutThumbnails === 0)}
              className="group p-6 bg-gradient-to-br from-purple-50 to-indigo-100 border-2 border-purple-200 rounded-xl hover:from-purple-100 hover:to-indigo-200 hover:border-purple-300 transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <div className="flex flex-col items-center gap-4">
                <div className="p-3 bg-purple-600 rounded-xl shadow-lg group-hover:shadow-xl transition-shadow">
                  <HiVideoCamera className="w-8 h-8 text-white" />
                </div>
                <div className="text-center">
                  <h4 className="font-semibold text-purple-900 mb-1">Generate Thumbnails</h4>
                  <p className="text-sm text-purple-700">
                    Create thumbnails for videos missing them
                  </p>
                  {thumbnailStatus.stats && thumbnailStatus.stats.videosWithoutThumbnails > 0 && (
                    <p className="text-xs text-purple-600 mt-1">
                      {thumbnailStatus.stats.videosWithoutThumbnails} videos need thumbnails
                    </p>
                  )}
                </div>
                {thumbnailStatus.isGenerating && (
                  <BiLoaderAlt className="w-5 h-5 text-purple-600 animate-spin" />
                )}
              </div>
            </button>
          </div>

          {/* Info Note */}
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mt-6">
            <div className="flex items-start gap-3">
              <HiVideoCamera className="w-5 h-5 text-purple-600 mt-0.5" />
              <div>
                <h4 className="font-medium text-purple-900 mb-1">Thumbnail Generation</h4>
                <div className="text-sm text-purple-800 space-y-2">
                  <p>
                    <strong>Process:</strong> Downloads each video from S3, extracts a frame at 2 seconds, and uploads the thumbnail back to S3.
                  </p>
                  <p>
                    <strong>Performance:</strong> This process can take time for large video files. Progress is logged to the console.
                  </p>
                  <p>
                    <strong>Requirements:</strong> Requires FFmpeg to be installed on the server for video processing.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Photo Thumbnails Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-green-50 to-emerald-50 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <HiPhotograph className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Photo Thumbnails</h3>
                <p className="text-sm text-gray-600">
                  Generate optimized thumbnails for photos
                </p>
              </div>
            </div>
            <button
              onClick={fetchPhotoThumbnailStats}
              className="p-2 text-green-600 hover:bg-green-100 rounded-lg transition-colors"
              title="Refresh Statistics"
            >
              <HiRefresh className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Photo Thumbnail Statistics */}
          {photoThumbnailStatus.stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-green-800 mb-1">
                  {photoThumbnailStatus.stats.totalPhotos}
                </div>
                <div className="text-sm text-green-600 font-medium">Total Photos</div>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-blue-800 mb-1">
                  {photoThumbnailStatus.stats.photosWithThumbnails}
                </div>
                <div className="text-sm text-blue-600 font-medium">With Thumbnails</div>
              </div>
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-orange-800 mb-1">
                  {photoThumbnailStatus.stats.photosWithoutThumbnails}
                </div>
                <div className="text-sm text-orange-600 font-medium">Need Thumbnails</div>
              </div>
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-purple-800 mb-1">
                  {photoThumbnailStatus.stats.coverage}%
                </div>
                <div className="text-sm text-purple-600 font-medium">Coverage</div>
              </div>
            </div>
          )}

          {/* Photo Thumbnail Status */}
          {photoThumbnailStatus.status !== 'idle' && (
            <div className={`rounded-lg p-4 ${
              photoThumbnailStatus.status === 'success' ? 'bg-green-50 border border-green-200' :
              photoThumbnailStatus.status === 'error' ? 'bg-red-50 border border-red-200' :
              'bg-blue-50 border border-blue-200'
            }`}>
              <div className="flex items-center gap-3">
                {photoThumbnailStatus.status === 'generating' && (
                  <BiLoaderAlt className="w-5 h-5 animate-spin text-blue-600" />
                )}
                <span className={`font-medium ${
                  photoThumbnailStatus.status === 'success' ? 'text-green-800' :
                  photoThumbnailStatus.status === 'error' ? 'text-red-800' :
                  'text-blue-800'
                }`}>
                  {photoThumbnailStatus.message}
                </span>
                {photoThumbnailStatus.status !== 'generating' && (
                  <button
                    onClick={() => setPhotoThumbnailStatus(prev => ({ ...prev, status: 'idle', message: '' }))}
                    className="ml-auto p-1 hover:bg-gray-200 rounded transition-colors"
                  >
                    <HiX className="w-4 h-4 text-gray-500" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Generate Photo Thumbnails Button */}
          <div className="flex justify-center">
            <button
              onClick={handleGeneratePhotoThumbnails}
              disabled={photoThumbnailStatus.isGenerating || (photoThumbnailStatus.stats?.photosWithoutThumbnails === 0)}
              className="group p-6 bg-gradient-to-br from-green-50 to-emerald-100 border-2 border-green-200 rounded-xl hover:from-green-100 hover:to-emerald-200 hover:border-green-300 transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <div className="flex flex-col items-center gap-4">
                <div className="p-3 bg-green-600 rounded-xl shadow-lg group-hover:shadow-xl transition-shadow">
                  <HiPhotograph className="w-8 h-8 text-white" />
                </div>
                <div className="text-center">
                  <h4 className="font-semibold text-green-900 mb-1">Generate Thumbnails</h4>
                  <p className="text-sm text-green-700">
                    Create optimized thumbnails for photos
                  </p>
                  {photoThumbnailStatus.stats && photoThumbnailStatus.stats.photosWithoutThumbnails > 0 && (
                    <p className="text-xs text-green-600 mt-1">
                      {photoThumbnailStatus.stats.photosWithoutThumbnails} photos need thumbnails
                    </p>
                  )}
                </div>
                {photoThumbnailStatus.isGenerating && (
                  <BiLoaderAlt className="w-5 h-5 text-green-600 animate-spin" />
                )}
              </div>
            </button>
          </div>

          {/* Info Note */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mt-6">
            <div className="flex items-start gap-3">
              <HiPhotograph className="w-5 h-5 text-green-600 mt-0.5" />
              <div>
                <h4 className="font-medium text-green-900 mb-1">Photo Thumbnail Generation</h4>
                <div className="text-sm text-green-800 space-y-2">
                  <p>
                    <strong>Process:</strong> Downloads each photo from S3, resizes it with proper orientation detection, and uploads the thumbnail back to S3.
                  </p>
                  <p>
                    <strong>Orientation:</strong> Automatically detects portrait/landscape orientation and generates appropriately sized thumbnails (240x320 for portrait, 320x240 for landscape).
                  </p>
                  <p>
                    <strong>Performance:</strong> Uses Sharp library for fast image processing. Much faster than video thumbnail generation.
                  </p>
                  <p>
                    <strong>Benefits:</strong> Dramatically reduces bandwidth usage when browsing photos by loading small thumbnails instead of full-size images.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* S3 Browser Section */}
      <S3Browser />
    </div>
  )
}