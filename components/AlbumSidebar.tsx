'use client'
import { useState } from 'react'
import { 
  HiChevronRight, HiCog
} from 'react-icons/hi'
import { 
  MdPhotoLibrary, MdFolder, MdLabel, 
  MdCollections, MdPhoto, MdMovie, MdSettings
} from 'react-icons/md'

export default function AlbumSidebar({ albums, active, onSelect, onCreate, mediaType, tags, activeTag, onSelectTag, onManageTags, activeSection, onSetActiveSection }:{ 
  albums:any[]; active:any; onSelect:(a:any)=>void; onCreate:(title:string)=>void; mediaType?: 'photos' | 'videos' | 'all'; 
  tags?: any[]; activeTag?: string | null; onSelectTag?: (tag: string | null) => void;
  onManageTags?: () => void; activeSection?: 'albums' | 'tags' | 'config'; onSetActiveSection?: (section: 'albums' | 'tags' | 'config') => void;
}){
  const [title, setTitle] = useState('')

  // Filter albums based on media type, but fall back to showing all if filtering would hide everything
  const filteredAlbums = (() => {
    if (mediaType === 'photos') {
      const photoAlbums = albums.filter(album => album.photoCount > 0)
      return photoAlbums.length > 0 ? photoAlbums : albums
    }
    if (mediaType === 'videos') {
      const videoAlbums = albums.filter(album => album.videoCount > 0)
      return videoAlbums.length > 0 ? videoAlbums : albums
    }
    return albums
  })()
  
  return (
    <aside className="border-r border-gray-200 bg-white h-full overflow-y-auto w-64 flex-shrink-0 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-100">
        <div className="flex items-center gap-2 text-gray-900">
          <MdCollections className="w-6 h-6 text-blue-600" />
          <h2 className="font-semibold text-lg">Library</h2>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 p-4 space-y-6 overflow-y-auto">
        
        {/* Albums Count Display */}
        <div className="space-y-3">
          <button
            onClick={() => {
              onSelect(null)
              onSetActiveSection?.('albums')
            }}
            className={`w-full flex items-center gap-2 text-left text-gray-900 font-medium hover:text-amber-600 transition-colors px-3 py-2 rounded-lg ${
              activeSection === 'albums' ? 'bg-amber-50 text-amber-700' : 'hover:bg-gray-50'
            }`}
          >
            <MdFolder className="w-5 h-5 text-amber-500" />
            <span>Albums</span>
            <span className="ml-auto text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
              {filteredAlbums.length}
            </span>
          </button>
          
          <div className="ml-7 text-sm text-gray-600">
            {filteredAlbums.length === 0 ? (
              <p>No albums created yet</p>
            ) : (
              <p>{filteredAlbums.length} album{filteredAlbums.length !== 1 ? 's' : ''} available</p>
            )}
          </div>
        </div>



        {/* Tags Count Display */}
        {tags && tags.length > 0 && (
          <div className="space-y-3">
            <button
              onClick={() => {
                onSelectTag?.(null)
                onSetActiveSection?.('tags')
              }}
              className={`w-full flex items-center gap-2 text-left text-gray-900 font-medium hover:text-green-600 transition-colors px-3 py-2 rounded-lg ${
                activeSection === 'tags' ? 'bg-green-50 text-green-700' : 'hover:bg-gray-50'
              }`}
            >
              <MdLabel className="w-5 h-5 text-green-500" />
              <span>Tags</span>
              <span className="ml-auto text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                {tags.length}
              </span>
            </button>
            
            <div className="ml-7 text-sm text-gray-600">
              {tags.length === 0 ? (
                <p>No tags created yet</p>
              ) : (
                <p>{tags.length} tag{tags.length !== 1 ? 's' : ''} available</p>
              )}
            </div>
          </div>
        )}

        {/* Configuration Section */}
        <div className="space-y-3">
          <button
            onClick={() => {
              onSetActiveSection?.('config')
            }}
            className={`w-full flex items-center gap-2 text-left text-gray-900 font-medium hover:text-purple-600 transition-colors px-3 py-2 rounded-lg ${
              activeSection === 'config' ? 'bg-purple-50 text-purple-700' : 'hover:bg-gray-50'
            }`}
          >
            <HiCog className="w-5 h-5 text-purple-500" />
            <span>Configuration</span>
          </button>
          
          <div className="ml-7 text-sm text-gray-600">
            <p>Import and manage settings</p>
          </div>
        </div>
      </div>

      {/* Manage Tags Section */}
      <div className="p-4 border-t border-gray-200 bg-gradient-to-r from-gray-50 to-slate-50">
        <button
          onClick={onManageTags}
          className="group w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-white border-2 border-gray-200 hover:border-blue-300 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 transition-all duration-300 text-sm font-medium shadow-sm hover:shadow-md transform hover:scale-105"
        >
          <div className="p-2 bg-gray-100 rounded-lg group-hover:bg-blue-100 transition-colors">
            <MdSettings className="w-4 h-4 text-gray-600 group-hover:text-blue-600 transition-colors" />
          </div>
          <div className="flex-1 text-left">
            <div className="text-gray-900 group-hover:text-blue-700 transition-colors font-semibold">
              Manage Tags
            </div>
            <div className="text-xs text-gray-500 group-hover:text-blue-600 transition-colors">
              Create, edit and organize tags
            </div>
          </div>
          <HiChevronRight className="w-4 h-4 text-gray-400 group-hover:text-blue-500 transition-all transform group-hover:translate-x-1" />
        </button>
      </div>
    </aside>
  )
}
