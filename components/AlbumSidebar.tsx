'use client'
import { useState } from 'react'
import { HiFolder, HiFolderOpen, HiPlus, HiPhotograph, HiTag } from 'react-icons/hi'
import { MdPhoto, MdMovie, MdPhotoLibrary } from 'react-icons/md'

export default function AlbumSidebar({ albums, active, onSelect, onCreate, mediaType, tags, activeTag, onSelectTag }:{ 
  albums:any[]; active:any; onSelect:(a:any)=>void; onCreate:(title:string)=>void; mediaType?: 'photos' | 'videos' | 'all'; 
  tags?: any[]; activeTag?: string | null; onSelectTag?: (tag: string | null) => void;
}){
  const [title, setTitle] = useState('')
  
  // Filter albums based on media type
  const filteredAlbums = albums.filter(album => {
    if (mediaType === 'photos') {
      return album.photoCount > 0
    } else if (mediaType === 'videos') {
      return album.videoCount > 0
    }
    // For 'all' or undefined, show all albums
    return true
  })
  
  return (
    <aside className="border-r border-gray-200 p-4 space-y-4 bg-white h-full overflow-y-auto w-64 flex-shrink-0">
      <div className="font-semibold text-lg flex items-center gap-2 text-gray-800">
        <MdPhotoLibrary className="w-5 h-5 text-blue-600" />
        Albums
      </div>
      
      <div className="space-y-3">
        <input 
          value={title} 
          onChange={e=>setTitle(e.target.value)} 
          placeholder="New album title" 
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors" 
        />
        <button 
          onClick={()=> { if(title){ onCreate(title); setTitle('') }}} 
          className="w-full bg-blue-600 text-white rounded-lg px-3 py-2 text-sm font-medium hover:bg-blue-700 transition-colors flex items-center gap-2 justify-center disabled:opacity-50"
          disabled={!title.trim()}
        >
          <HiPlus className="w-4 h-4" />
          Create Album
        </button>
      </div>
      
      <div className="pt-2 space-y-1">
        <button 
          onClick={()=>onSelect(null)} 
          className={`block w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center gap-2 text-sm ${
            !active 
              ? 'bg-blue-50 text-blue-700 border border-blue-200 font-medium' 
              : 'text-gray-700 hover:bg-gray-50'
          }`}
        >
          <MdPhotoLibrary className="w-4 h-4" />
          <span className="flex-1">All Media</span>
        </button>
        
        {filteredAlbums.map(a => (
          <button 
            key={a.id} 
            onClick={()=>onSelect(a)} 
            className={`block w-full text-left px-3 py-2 rounded-lg transition-colors text-sm ${
              active?.id===a.id 
                ? 'bg-blue-50 text-blue-700 border border-blue-200 font-medium' 
                : 'text-gray-700 hover:bg-gray-50'
            }`}
          >
            <div className="flex items-center gap-2">
              {active?.id === a.id ? 
                <HiFolderOpen className="w-4 h-4 text-blue-600 flex-shrink-0" /> : 
                <HiFolder className="w-4 h-4 text-gray-500 flex-shrink-0" />
              }
              <span className="flex-1 truncate font-medium">{a.title}</span>
            </div>
            {(
              (mediaType === 'photos' && a.photoCount > 0) ||
              (mediaType === 'videos' && a.videoCount > 0) ||
              (mediaType === 'all' && (a.photoCount > 0 || a.videoCount > 0)) ||
              (!mediaType && (a.photoCount > 0 || a.videoCount > 0))
            ) && (
              <div className="flex items-center gap-3 mt-1 ml-6 text-xs text-gray-500">
                {(mediaType === 'photos' || mediaType === 'all' || !mediaType) && a.photoCount > 0 && (
                  <span className="flex items-center gap-1">
                    <MdPhoto className="w-3 h-3" />
                    <span className="font-medium">{a.photoCount}</span>
                  </span>
                )}
                {(mediaType === 'videos' || mediaType === 'all' || !mediaType) && a.videoCount > 0 && (
                  <span className="flex items-center gap-1">
                    <MdMovie className="w-3 h-3" />
                    <span className="font-medium">{a.videoCount}</span>
                  </span>
                )}
              </div>
            )}
          </button>
        ))}
      </div>

      {/* Tags Section */}
      {tags && tags.length > 0 && (
        <>
          <div className="border-t border-gray-200 pt-4">
            <div className="font-semibold text-lg flex items-center gap-2 text-gray-800 mb-3">
              <HiTag className="w-5 h-5 text-green-600" />
              Tags
            </div>
            
            <div className="space-y-1">
              <button 
                onClick={() => onSelectTag?.(null)} 
                className={`block w-full text-left px-3 py-2 rounded-lg transition-colors flex items-center gap-2 text-sm ${
                  !activeTag 
                    ? 'bg-green-50 text-green-700 border border-green-200 font-medium' 
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <HiTag className="w-4 h-4" />
                <span className="flex-1">All Tags</span>
              </button>
              
              {tags.map(tag => (
                <button 
                  key={tag.id} 
                  onClick={() => onSelectTag?.(tag.name)} 
                  className={`block w-full text-left px-3 py-2 rounded-lg transition-colors text-sm ${
                    activeTag === tag.name 
                      ? 'bg-green-50 text-green-700 border border-green-200 font-medium' 
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <HiTag className={`w-4 h-4 flex-shrink-0 ${
                      activeTag === tag.name ? 'text-green-600' : 'text-gray-500'
                    }`} />
                    <span className="flex-1 truncate font-medium">{tag.name}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </aside>
  )
}
