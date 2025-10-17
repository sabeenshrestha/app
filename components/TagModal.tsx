'use client'
import { useState, useEffect, useRef } from 'react'
import { HiX, HiTag, HiCheck } from 'react-icons/hi'

interface TagModalProps {
  isOpen: boolean
  onClose: () => void
  onApplyTag: (tagName: string) => Promise<void>
  selectedCount: number
}

export default function TagModal({ isOpen, onClose, onApplyTag, selectedCount }: TagModalProps) {
  const [tagInput, setTagInput] = useState('')
  const [suggestions, setSuggestions] = useState<{ id: number; name: string }[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Fetch tag suggestions when input changes
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (tagInput.trim().length < 1) {
        setSuggestions([])
        setShowSuggestions(false)
        return
      }

      try {
        const response = await fetch('/api/tags')
        if (response.ok) {
          const allTags = await response.json()
          const filtered = allTags.filter((tag: { name: string }) =>
            tag.name.toLowerCase().includes(tagInput.toLowerCase())
          )
          setSuggestions(filtered)
          setShowSuggestions(filtered.length > 0)
        }
      } catch (error) {
        console.error('Failed to fetch tags:', error)
      }
    }

    const debounceTimeout = setTimeout(fetchSuggestions, 200)
    return () => clearTimeout(debounceTimeout)
  }, [tagInput])

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isOpen])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tagInput.trim()) return

    setIsLoading(true)
    try {
      await onApplyTag(tagInput.trim())
      setTagInput('')
      setSuggestions([])
      setShowSuggestions(false)
      onClose()
    } catch (error) {
      console.error('Failed to apply tag:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSuggestionClick = (tagName: string) => {
    setTagInput(tagName)
    setShowSuggestions(false)
    inputRef.current?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose()
    }
    if (e.key === 'ArrowDown' && suggestions.length > 0) {
      e.preventDefault()
      setShowSuggestions(true)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <HiTag className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-900">Apply Tag</h2>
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
          Adding tag to {selectedCount} selected item{selectedCount !== 1 ? 's' : ''}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <input
              ref={inputRef}
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter tag name (e.g., family, vacation, nature)"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              disabled={isLoading}
            />

            {/* Suggestions dropdown */}
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-10 max-h-48 overflow-y-auto">
                {suggestions.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => handleSuggestionClick(tag.name)}
                    className="w-full text-left px-3 py-2 hover:bg-gray-50 transition-colors text-sm flex items-center gap-2"
                  >
                    <HiTag className="w-3 h-3 text-gray-400" />
                    {tag.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={!tagInput.trim() || isLoading}
              className="flex-1 bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 justify-center"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Applying...
                </>
              ) : (
                <>
                  <HiCheck className="w-4 h-4" />
                  Apply Tag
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

        {/* Hint */}
        <div className="mt-4 text-xs text-gray-500">
          Start typing to see existing tags or create a new one
        </div>
      </div>
    </div>
  )
}