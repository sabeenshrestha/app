'use client'
import { useState, useRef, useCallback, useEffect } from 'react'
import PhotoCard from './PhotoCard'

export default function Gallery({ photos, selected, setSelected, onVideoClick }:{ 
  photos:any[]; 
  selected:Set<number>; 
  setSelected:(s:Set<number>)=>void;
  onVideoClick?: (media: any) => void; // Renamed to handle both photos and videos
}){
  const [isSelecting, setIsSelecting] = useState(false)
  const [recentlySelected, setRecentlySelected] = useState(false)
  const [selectionStart, setSelectionStart] = useState({ x: 0, y: 0 })
  const [selectionEnd, setSelectionEnd] = useState({ x: 0, y: 0 })
  const [initialSelection, setInitialSelection] = useState<Set<number>>(new Set())
  const galleryRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<Map<number, HTMLDivElement>>(new Map())

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // Allow selection starting from anywhere, including cards
    e.preventDefault()
    const rect = galleryRef.current?.getBoundingClientRect()
    if (!rect) return

    const x = e.clientX - rect.left
    const y = e.clientY - rect.top + galleryRef.current!.scrollTop

    setIsSelecting(true)
    setSelectionStart({ x, y })
    setSelectionEnd({ x, y })
    setInitialSelection(new Set(selected))
  }, [selected])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isSelecting || !galleryRef.current) return

    const rect = galleryRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top + galleryRef.current.scrollTop

    setSelectionEnd({ x, y })

    // Calculate selection rectangle
    const selectionRect = {
      left: Math.min(selectionStart.x, x),
      top: Math.min(selectionStart.y, y),
      right: Math.max(selectionStart.x, x),
      bottom: Math.max(selectionStart.y, y)
    }

    // Find cards that intersect with selection rectangle
    const newSelected = new Set(initialSelection)
    
    cardRefs.current.forEach((cardEl, photoId) => {
      const cardRect = cardEl.getBoundingClientRect()
      const galleryRect = galleryRef.current!.getBoundingClientRect()
      
      const cardRelativeRect = {
        left: cardRect.left - galleryRect.left,
        top: cardRect.top - galleryRect.top + galleryRef.current!.scrollTop,
        right: cardRect.right - galleryRect.left,
        bottom: cardRect.bottom - galleryRect.top + galleryRef.current!.scrollTop
      }

      const intersects = !(
        cardRelativeRect.right < selectionRect.left ||
        cardRelativeRect.left > selectionRect.right ||
        cardRelativeRect.bottom < selectionRect.top ||
        cardRelativeRect.top > selectionRect.bottom
      )

      if (intersects) {
        if (e.ctrlKey || e.metaKey) {
          // Toggle selection when holding Ctrl/Cmd
          if (initialSelection.has(photoId)) {
            newSelected.delete(photoId)
          } else {
            newSelected.add(photoId)
          }
        } else {
          newSelected.add(photoId)
        }
      } else if (!(e.ctrlKey || e.metaKey)) {
        // Remove from selection if not holding Ctrl/Cmd
        if (!initialSelection.has(photoId)) {
          newSelected.delete(photoId)
        }
      }
    })

    setSelected(newSelected)
  }, [isSelecting, selectionStart, initialSelection, setSelected])

  const handleMouseUp = useCallback(() => {
    if (isSelecting) {
      setIsSelecting(false)
      setRecentlySelected(true)
      // Clear the recently selected flag after a short delay
      setTimeout(() => setRecentlySelected(false), 150)
    }
  }, [isSelecting])

  // Add global mouse up listener
  useEffect(() => {
    if (isSelecting) {
      const handleGlobalMouseUp = () => {
        setIsSelecting(false)
        setRecentlySelected(true)
        setTimeout(() => setRecentlySelected(false), 150)
      }
      document.addEventListener('mouseup', handleGlobalMouseUp)
      return () => document.removeEventListener('mouseup', handleGlobalMouseUp)
    }
  }, [isSelecting])
  if (!photos || photos.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        <div className="text-center">
          <p className="text-lg">No media found</p>
          <p className="text-sm">Try adjusting your filters or upload some photos/videos</p>
        </div>
      </div>
    )
  }

  const selectionRect = isSelecting ? {
    left: Math.min(selectionStart.x, selectionEnd.x),
    top: Math.min(selectionStart.y, selectionEnd.y),
    width: Math.abs(selectionEnd.x - selectionStart.x),
    height: Math.abs(selectionEnd.y - selectionStart.y)
  } : null

  return (
    <div 
      ref={galleryRef}
      className="relative select-none"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {photos.map(p => (
          <div 
            key={p.id}
            data-card-id={p.id}
            ref={(el) => {
              if (el) {
                cardRefs.current.set(p.id, el)
              } else {
                cardRefs.current.delete(p.id)
              }
            }}
          >
            <PhotoCard 
              photo={p} 
              selected={selected} 
              setSelected={setSelected} 
              onVideoClick={onVideoClick}
              isSelecting={isSelecting || recentlySelected}
            />
          </div>
        ))}
      </div>
      
      {/* Selection rectangle */}
      {isSelecting && selectionRect && (
        <div
          className="absolute border-2 border-blue-500 bg-blue-500 bg-opacity-10 pointer-events-none z-10"
          style={{
            left: selectionRect.left,
            top: selectionRect.top,
            width: selectionRect.width,
            height: selectionRect.height,
          }}
        />
      )}
    </div>
  )
}
