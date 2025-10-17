'use client'
import { useState } from 'react'
import { 
  HiFolderAdd, HiCollection, HiTag, 
  HiOutlineFolder, HiOutlineCollection, HiOutlineTag,
  HiChevronDown, HiChevronRight, HiPlus, HiPencil, HiTrash, HiCheck, HiX
} from 'react-icons/hi'
import { 
  MdPhotoLibrary, MdFolder, MdLabel, MdAdd, 
  MdExpandMore, MdExpandLess, MdCollections,
  MdPhoto, MdMovie, MdVideoLibrary, MdEdit, MdDelete, MdSettings
} from 'react-icons/md'

export default function AlbumSidebar({ albums, active, onSelect, onCreate, mediaType, tags, activeTag, onSelectTag, onManageTags }:{ 
  albums:any[]; active:any; onSelect:(a:any)=>void; onCreate:(title:string)=>void; mediaType?: 'photos' | 'videos' | 'all'; 
  tags?: any[]; activeTag?: string | null; onSelectTag?: (tag: string | null) => void;
  onManageTags?: () => void;
}){
  const [title, setTitle] = useState('')
  const [albumsExpanded, setAlbumsExpanded] = useState(true)
  const [tagsExpanded, setTagsExpanded] = useState(true)
  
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
        
        {/* Quick Access */}
        <div className="space-y-2">
          <button 
            onClick={()=>onSelect(null)} 
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
              !active 
                ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg' 
                : 'text-gray-700 hover:bg-gray-50 border border-gray-200'
            }`}
          >
            <MdPhotoLibrary className="w-5 h-5 flex-shrink-0" />
            <div className="flex-1 text-left">
              <div className="font-medium">All Media</div>
              <div className={`text-xs ${!active ? 'text-blue-100' : 'text-gray-500'}`}>
                View everything
              </div>
            </div>
          </button>
        </div>

        {/* Albums Section */}
        <div className="space-y-3">
          <button
            onClick={() => setAlbumsExpanded(!albumsExpanded)}
            className="w-full flex items-center gap-2 text-left text-gray-900 font-medium hover:text-blue-600 transition-colors"
          >
            {albumsExpanded ? (
              <HiChevronDown className="w-4 h-4 text-gray-500" />
            ) : (
              <HiChevronRight className="w-4 h-4 text-gray-500" />
            )}
            <MdFolder className="w-5 h-5 text-amber-500" />
            <span>Albums</span>
            <span className="ml-auto text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
              {filteredAlbums.length}
            </span>
          </button>

          {albumsExpanded && (
            <div className="space-y-2 ml-6">
              {/* Album List */}
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {filteredAlbums.map(a => (
                  <button 
                    key={a.id} 
                    onClick={()=>onSelect(a)} 
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition-all duration-200 ${
                      active?.id===a.id 
                        ? 'bg-gradient-to-r from-blue-50 to-blue-100 text-blue-700 border border-blue-200 shadow-sm' 
                        : 'text-gray-700 hover:bg-gray-50 hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <HiOutlineFolder className={`w-4 h-4 flex-shrink-0 ${
                        active?.id === a.id ? 'text-blue-600' : 'text-gray-400'
                      }`} />
                      <span className="flex-1 truncate font-medium text-sm">{a.title}</span>
                      
                      {/* Total count badge */}
                      {(a.photoCount > 0 || a.videoCount > 0) && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          active?.id === a.id 
                            ? 'bg-blue-200 text-blue-800' 
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {a.photoCount + a.videoCount}
                        </span>
                      )}
                    </div>
                    
                    {/* Detailed counts when active */}
                    {active?.id === a.id && (a.photoCount > 0 || a.videoCount > 0) && (
                      <div className="flex items-center gap-2 mt-1.5 ml-6">
                        {a.photoCount > 0 && (
                          <span className="flex items-center gap-1 bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-medium">
                            <MdPhoto className="w-3 h-3" />
                            {a.photoCount}
                          </span>
                        )}
                        {a.videoCount > 0 && (
                          <span className="flex items-center gap-1 bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full text-xs font-medium">
                            <MdMovie className="w-3 h-3" />
                            {a.videoCount}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>



        {/* Tags Section */}
        {tags && tags.length > 0 && (
          <div className="space-y-3">
            <button
              onClick={() => setTagsExpanded(!tagsExpanded)}
              className="w-full flex items-center gap-2 text-left text-gray-900 font-medium hover:text-green-600 transition-colors"
            >
              {tagsExpanded ? (
                <HiChevronDown className="w-4 h-4 text-gray-500" />
              ) : (
                <HiChevronRight className="w-4 h-4 text-gray-500" />
              )}
              <MdLabel className="w-5 h-5 text-green-500" />
              <span>Tags</span>
              <span className="ml-auto text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                {tags.length}
              </span>
            </button>

            {tagsExpanded && (
              <div className="space-y-2 ml-6">
                {/* All Tags */}
                <button 
                  onClick={() => onSelectTag?.(null)} 
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-all duration-200 ${
                    !activeTag 
                      ? 'bg-gradient-to-r from-green-50 to-green-100 text-green-700 border border-green-200 shadow-sm' 
                      : 'text-gray-700 hover:bg-gray-50 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <HiOutlineTag className={`w-4 h-4 flex-shrink-0 ${
                      !activeTag ? 'text-green-600' : 'text-gray-400'
                    }`} />
                    <span className="font-medium text-sm">All Tags</span>
                  </div>
                </button>
                
                {/* Tag List */}
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {tags.map(tag => (
                    <button 
                      key={tag.id} 
                      onClick={() => onSelectTag?.(tag.name)} 
                      className={`w-full text-left px-3 py-2.5 rounded-lg transition-all duration-200 ${
                        activeTag === tag.name 
                          ? 'bg-gradient-to-r from-green-50 to-green-100 text-green-700 border border-green-200 shadow-sm' 
                          : 'text-gray-700 hover:bg-gray-50 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                          activeTag === tag.name ? 'bg-green-500' : 'bg-gray-300'
                        }`} />
                        <span className="flex-1 truncate text-sm font-medium">{tag.name}</span>
                        
                        {/* Media count badge */}
                        {tag.totalCount > 0 && (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            activeTag === tag.name 
                              ? 'bg-green-200 text-green-800' 
                              : 'bg-gray-100 text-gray-600'
                          }`}>
                            {tag.totalCount}
                          </span>
                        )}
                      </div>
                      
                      {/* Detailed counts when expanded/active */}
                      {activeTag === tag.name && (tag.photoCount > 0 || tag.videoCount > 0) && (
                        <div className="flex items-center gap-2 mt-1.5 ml-4">
                          {tag.photoCount > 0 && (
                            <span className="flex items-center gap-1 bg-green-200 text-green-700 px-2 py-0.5 rounded-full text-xs font-medium">
                              <MdPhoto className="w-3 h-3" />
                              {tag.photoCount}
                            </span>
                          )}
                          {tag.videoCount > 0 && (
                            <span className="flex items-center gap-1 bg-purple-200 text-purple-700 px-2 py-0.5 rounded-full text-xs font-medium">
                              <MdMovie className="w-3 h-3" />
                              {tag.videoCount}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Manage Tags Section */}
      <div className="p-4 border-t border-gray-200">
        <button
          onClick={onManageTags}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-gray-700 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 hover:text-blue-700 transition-all duration-200 text-sm font-medium"
        >
          <MdSettings className="w-5 h-5" />
          <span>Manage Tags</span>
        </button>
      </div>
    </aside>
  )
}
