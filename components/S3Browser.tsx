'use client'
import { useState, useEffect } from 'react'
import { HiFolder, HiDocument, HiRefresh, HiPhotograph, HiVideoCamera } from 'react-icons/hi'
import { BiLoaderAlt } from 'react-icons/bi'
import { MdChevronRight, MdHome } from 'react-icons/md'

interface S3Object {
  name: string
  type: 'folder' | 'file'
  fullPath: string
  size?: number
  lastModified?: string
  extension?: string
}

interface S3BrowseResult {
  success: boolean
  bucket: string
  prefix: string
  folders: S3Object[]
  files: S3Object[]
  totalFolders: number
  totalFiles: number
  isTruncated: boolean
}

export default function S3Browser() {
  const [currentPrefix, setCurrentPrefix] = useState('')
  const [data, setData] = useState<S3BrowseResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pathHistory, setPathHistory] = useState<string[]>([''])

  const fetchData = async (prefix: string = '') => {
    setLoading(true)
    setError(null)
    
    try {
      const url = `/api/s3/browse${prefix ? `?prefix=${encodeURIComponent(prefix)}` : ''}`
      const response = await fetch(url)
      const result = await response.json()
      
      if (response.ok) {
        setData(result)
        setCurrentPrefix(prefix)
      } else {
        throw new Error(result.details || result.error || 'Failed to browse S3')
      }
    } catch (err) {
      console.error('S3 browse error:', err)
      setError(err instanceof Error ? err.message : 'Failed to browse S3')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData('')
  }, [])

  const handleFolderClick = (folder: S3Object) => {
    const newPrefix = folder.fullPath
    setPathHistory([...pathHistory, newPrefix])
    fetchData(newPrefix)
  }

  const handleBreadcrumbClick = (index: number) => {
    const newHistory = pathHistory.slice(0, index + 1)
    const newPrefix = newHistory[newHistory.length - 1]
    setPathHistory(newHistory)
    fetchData(newPrefix)
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
  }

  const getFileIcon = (extension: string) => {
    const videoExtensions = ['.mp4', '.avi', '.mov', '.wmv', '.flv', '.webm', '.mkv', '.m4v', '.3gp', '.ogv']
    const photoExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff', '.tif']
    
    if (videoExtensions.includes(extension.toLowerCase())) {
      return <HiVideoCamera className="w-5 h-5 text-purple-500" />
    } else if (photoExtensions.includes(extension.toLowerCase())) {
      return <HiPhotograph className="w-5 h-5 text-green-500" />
    }
    return <HiDocument className="w-5 h-5 text-gray-500" />
  }

  const breadcrumbs = pathHistory.map((path, index) => {
    if (index === 0) return { name: 'Root', path: '' }
    const pathParts = path.split('/').filter(Boolean)
    return { name: pathParts[pathParts.length - 1] || 'Root', path }
  })

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 bg-gradient-to-r from-indigo-50 to-blue-50 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-100 rounded-lg">
              <HiFolder className="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">S3 Bucket Browser</h3>
              <p className="text-sm text-gray-600">
                {data ? `Browsing: ${data.bucket}` : 'Browse your S3 bucket contents'}
              </p>
            </div>
          </div>
          <button
            onClick={() => fetchData(currentPrefix)}
            disabled={loading}
            className="p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
          >
            {loading ? (
              <BiLoaderAlt className="w-5 h-5 animate-spin" />
            ) : (
              <HiRefresh className="w-5 h-5" />
            )}
          </button>
        </div>
        
        {/* Breadcrumb */}
        {breadcrumbs.length > 0 && (
          <div className="flex items-center gap-2 mt-3 text-sm">
            {breadcrumbs.map((crumb, index) => (
              <div key={index} className="flex items-center gap-2">
                {index === 0 ? (
                  <MdHome className="w-4 h-4 text-indigo-600" />
                ) : (
                  <MdChevronRight className="w-4 h-4 text-gray-400" />
                )}
                <button
                  onClick={() => handleBreadcrumbClick(index)}
                  className={`px-2 py-1 rounded transition-colors ${
                    index === breadcrumbs.length - 1
                      ? 'bg-indigo-600 text-white'
                      : 'text-indigo-600 hover:bg-indigo-100'
                  }`}
                >
                  {crumb.name}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-6">
        {error ? (
          <div className="text-center py-8">
            <div className="text-red-600 font-medium mb-2">Error</div>
            <div className="text-gray-600 text-sm">{error}</div>
            <button
              onClick={() => fetchData(currentPrefix)}
              className="mt-4 px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
            >
              Try Again
            </button>
          </div>
        ) : loading ? (
          <div className="text-center py-8">
            <BiLoaderAlt className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-4" />
            <div className="text-gray-600">Loading S3 contents...</div>
          </div>
        ) : data ? (
          <div className="space-y-6">
            {/* Summary */}
            <div className="flex items-center gap-6 text-sm text-gray-600">
              <div className="flex items-center gap-2">
                <HiFolder className="w-4 h-4" />
                <span>{data.totalFolders} folders</span>
              </div>
              <div className="flex items-center gap-2">
                <HiDocument className="w-4 h-4" />
                <span>{data.totalFiles} files</span>
              </div>
              {data.isTruncated && (
                <div className="text-amber-600 font-medium">
                  Results truncated (showing first 1000 items)
                </div>
              )}
            </div>

            {/* Folders */}
            {data.folders.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-medium text-gray-900 flex items-center gap-2">
                  <HiFolder className="w-4 h-4" />
                  Folders
                </h4>
                <div className="grid grid-cols-1 gap-2">
                  {data.folders.map((folder, index) => (
                    <button
                      key={index}
                      onClick={() => handleFolderClick(folder)}
                      className="flex items-center gap-3 p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-left"
                    >
                      <HiFolder className="w-5 h-5 text-blue-500 flex-shrink-0" />
                      <span className="font-medium text-gray-900">{folder.name}</span>
                      <MdChevronRight className="w-4 h-4 text-gray-400 ml-auto" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Files */}
            {data.files.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-medium text-gray-900 flex items-center gap-2">
                  <HiDocument className="w-4 h-4" />
                  Files
                </h4>
                <div className="grid grid-cols-1 gap-2">
                  {data.files.map((file, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
                    >
                      {getFileIcon(file.extension || '')}
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-gray-900 truncate">{file.name}</div>
                        <div className="text-sm text-gray-500">
                          {formatFileSize(file.size || 0)}
                          {file.lastModified && (
                            <span className="ml-2">
                              • Modified {new Date(file.lastModified).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty State */}
            {data.folders.length === 0 && data.files.length === 0 && (
              <div className="text-center py-8">
                <HiFolder className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <div className="text-gray-600">No files or folders found</div>
                <div className="text-sm text-gray-500 mt-2">
                  This folder appears to be empty
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}