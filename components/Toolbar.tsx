'use client'
import { useState, useEffect, useRef } from 'react'
import { HiSearch, HiTrash, HiPlus, HiCheck, HiTag, HiDotsVertical, HiX } from 'react-icons/hi'
import { MdFilterList, MdLabel, MdLabelOff, MdSelectAll } from 'react-icons/md'
import { BiTagAlt } from 'react-icons/bi'
import { RiAddBoxLine } from 'react-icons/ri'

export default function Toolbar({ tags, filterTag, onFilterTag, onDelete, onAddToAlbum, onSelectNone, onSelectAll, onApplyTag, onUntag, selectedCount, totalCount, showVideoSizeSort = false, videoSizeSort = '', onVideoSizeSortChange }:{
  tags: any[]; filterTag: string; onFilterTag: (v:string)=>void; onDelete: ()=>void; onAddToAlbum:(id:number)=>void; onSelectNone: ()=>void; onSelectAll: ()=>void; onApplyTag?: ()=>void; onUntag?: ()=>void; selectedCount:number; totalCount:number; showVideoSizeSort?: boolean; videoSizeSort?: '' | 'asc' | 'desc'; onVideoSizeSortChange?: (order: '' | 'asc' | 'desc') => void;
}){
  const [albumId, setAlbumId] = useState('')
  const [showMoreActions, setShowMoreActions] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  
  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowMoreActions(false)
      }
    }
    
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])
  
  return (
    <div className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-lg shadow-sm">
      {/* Left side - Search and filter */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <HiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input 
            value={filterTag} 
            onChange={e=>onFilterTag(e.target.value)} 
            placeholder="Filter by tag" 
            className="border border-gray-300 rounded-lg pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors w-48" 
          />
          {filterTag && (
            <button
              onClick={() => onFilterTag('')}
              className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <HiX className="w-4 h-4" />
            </button>
          )}
        </div>
        {showVideoSizeSort && (
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600">Sort by size</label>
            <select
              value={videoSizeSort}
              onChange={(e) => onVideoSizeSortChange && onVideoSizeSortChange(e.target.value as '' | 'asc' | 'desc')}
              className="border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Default</option>
              <option value="asc">Small → Large</option>
              <option value="desc">Large → Small</option>
            </select>
          </div>
        )}
      </div>

      {/* Center - Selection info */}
      {selectedCount > 0 && (
        <div className="flex items-center gap-2 text-sm text-blue-700 bg-blue-50 px-4 py-2 rounded-full border border-blue-200 font-medium">
          <HiCheck className="w-4 h-4" />
          {selectedCount} selected
        </div>
      )}

      {/* Right side - Action buttons */}
      <div className="flex items-center gap-2">
        {/* Selection controls */}
        {selectedCount > 0 ? (
          <div className="flex items-center gap-1 mr-2">
            <button 
              onClick={onSelectNone} 
              className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors" 
              title="Clear selection"
            >
              <HiX className="w-4 h-4" />
            </button>
            <button 
              onClick={onSelectAll} 
              className="p-2 rounded-lg text-green-600 hover:bg-green-50 transition-colors"
              disabled={selectedCount === totalCount || totalCount === 0}
              title="Select all"
            >
              <MdSelectAll className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button 
            onClick={onSelectAll} 
            className="px-3 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 transition-colors flex items-center gap-2 text-sm font-medium"
            disabled={totalCount === 0}
          >
            <MdSelectAll className="w-4 h-4" />
            Select All
          </button>
        )}

        {/* Tag actions - only show when items are selected */}
        {selectedCount > 0 && (
          <div className="flex items-center gap-1 border-l border-gray-200 pl-3 ml-1">
            <button 
              onClick={onApplyTag} 
              className="px-3 py-2 rounded-lg bg-green-50 border border-green-200 text-green-700 hover:bg-green-100 transition-colors flex items-center gap-2 text-sm font-medium"
            >
              <MdLabel className="w-4 h-4" />
              Tag
            </button>
            <button 
              onClick={onUntag} 
              className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 transition-colors flex items-center gap-2 text-sm font-medium"
            >
              <MdLabelOff className="w-4 h-4" />
              Untag
            </button>
          </div>
        )}

        {/* More actions dropdown */}
        <div className="relative border-l border-gray-200 pl-3 ml-1" ref={dropdownRef}>
          <button
            onClick={() => setShowMoreActions(!showMoreActions)}
            className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
            title="More actions"
          >
            <HiDotsVertical className="w-4 h-4" />
          </button>
          
          {showMoreActions && (
            <div className="absolute right-0 top-full mt-2 bg-white border border-gray-200 rounded-lg shadow-lg z-10 min-w-48">
              <div className="p-2 space-y-1">
                <div className="px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wide border-b border-gray-100">
                  Album Actions
                </div>
                <div className="flex items-center gap-2 p-2">
                  <input 
                    value={albumId} 
                    onChange={e=>setAlbumId(e.target.value)} 
                    placeholder="Album ID" 
                    className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500" 
                  />
                  <button 
                    onClick={()=> albumId && onAddToAlbum(Number(albumId))} 
                    className="px-3 py-1 rounded bg-blue-600 text-white text-sm hover:bg-blue-700 transition-colors flex items-center gap-1 disabled:opacity-50"
                    disabled={!albumId.trim()}
                  >
                    <RiAddBoxLine className="w-3 h-3" />
                    Add
                  </button>
                </div>
                <div className="border-t border-gray-100 pt-1">
                  <button 
                    onClick={() => {}} // Disabled - do nothing
                    className="w-full text-left px-3 py-2 text-sm text-gray-400 cursor-not-allowed flex items-center gap-2" 
                    disabled={true}
                    title="Delete functionality is currently disabled"
                  >
                    <HiTrash className="w-4 h-4" />
                    Delete Selected (Disabled)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
