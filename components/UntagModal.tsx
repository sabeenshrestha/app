'use client'
import { useState, useEffect } from 'react'
import { HiX, HiTag, HiTrash } from 'react-icons/hi'

interface UntagModalProps {
  isOpen: boolean
  onClose: () => void
  onRemoveTag: (tagName: string) => Promise<void>
  selectedCount: number
  selectedMedia: any[]
}

export default function UntagModal({ isOpen, onClose, onRemoveTag, selectedCount, selectedMedia }: UntagModalProps) {
  const [availableTags, setAvailableTags] = useState<{ name: string; count: number }[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedTag, setSelectedTag] = useState<string>('')

  // Get all tags that are applied to the selected media
  useEffect(() => {
    if (isOpen && selectedMedia.length > 0) {
      const tagCounts = new Map<string, number>()
      
      selectedMedia.forEach(item => {
        if (item.tags) {
          item.tags.forEach((tag: { name: string }) => {
            tagCounts.set(tag.name, (tagCounts.get(tag.name) || 0) + 1)
          })
        }
      })
      
      const tags = Array.from(tagCounts.entries()).map(([name, count]) => ({
        name,
        count
      })).sort((a, b) => a.name.localeCompare(b.name))
      
      setAvailableTags(tags)
      setSelectedTag('')
    }
  }, [isOpen, selectedMedia])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTag) return

    setIsLoading(true)
    try {
      await onRemoveTag(selectedTag)
      setSelectedTag('')
      onClose()
    } catch (error) {
      console.error('Failed to remove tag:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose()
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <HiTrash className="w-5 h-5 text-red-600" />
            <h2 className="text-lg font-semibold text-gray-900">Remove Tag</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <HiX className="w-5 h-5" />
          </button>
        </div>

        {/* Selected count */}
        <div className="mb-4 text-sm text-gray-600">
          Removing tag from {selectedCount} selected item{selectedCount !== 1 ? 's' : ''}
        </div>

        {/* Available tags */}
        {availableTags.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <HiTag className="w-8 h-8 mx-auto mb-2 text-gray-300" />
            <p>No tags found on selected items</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                Select tag to remove:
              </label>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {availableTags.map((tag) => (
                  <label
                    key={tag.name}
                    className={`flex items-center p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedTag === tag.name
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    <input
                      type="radio"
                      name="tag"
                      value={tag.name}
                      checked={selectedTag === tag.name}
                      onChange={(e) => setSelectedTag(e.target.value)}
                      className="sr-only"
                    />
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-2">
                        <HiTag className="w-4 h-4 text-gray-400" />
                        <span className="font-medium">{tag.name}</span>
                      </div>
                      <span className="text-xs text-gray-500 bg-white px-2 py-1 rounded-full">
                        {tag.count} of {selectedCount}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={!selectedTag || isLoading}
                className="flex-1 bg-red-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 justify-center"
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Removing...
                  </>
                ) : (
                  <>
                    <HiTrash className="w-4 h-4" />
                    Remove Tag
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Hint */}
        <div className="mt-4 text-xs text-gray-500">
          Select a tag to remove it from all selected items
        </div>
      </div>
    </div>
  )
}