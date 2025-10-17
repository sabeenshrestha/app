'use client'
import { useState, useEffect } from 'react'
import { HiTrash, HiPencil, HiCheck, HiX, HiPlus } from 'react-icons/hi'
import { BiLoaderAlt } from 'react-icons/bi'

interface Tag {
  id: number
  name: string
  photoCount: number
  videoCount: number
  totalCount: number
}

export default function TagManagement() {
  const [tags, setTags] = useState<Tag[]>([])
  const [loading, setLoading] = useState(true)
  const [editingTag, setEditingTag] = useState<number | null>(null)
  const [editValue, setEditValue] = useState('')
  const [newTagName, setNewTagName] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [actionLoading, setActionLoading] = useState<number | null>(null)

  // Load tags on component mount
  useEffect(() => {
    loadTags()
  }, [])

  const loadTags = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/tags')
      if (response.ok) {
        const tagsData = await response.json()
        setTags(tagsData)
      }
    } catch (error) {
      console.error('Failed to load tags:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleEditStart = (tag: Tag) => {
    setEditingTag(tag.id)
    setEditValue(tag.name)
  }

  const handleEditCancel = () => {
    setEditingTag(null)
    setEditValue('')
  }

  const handleEditSave = async (tagId: number) => {
    if (!editValue.trim()) return

    const tag = tags.find(t => t.id === tagId)
    if (!tag) return

    try {
      setActionLoading(tagId)
      const response = await fetch('/api/tags/manage', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          oldName: tag.name,
          newName: editValue.trim()
        })
      })

      if (response.ok) {
        await loadTags()
        setEditingTag(null)
        setEditValue('')
      } else {
        const errorData = await response.json()
        alert(`Failed to update tag: ${errorData.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Failed to update tag:', error)
      alert('Failed to update tag')
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (tagId: number, tagName: string) => {
    if (!confirm(`Are you sure you want to delete the tag "${tagName}"? This will remove it from all associated media.`)) {
      return
    }

    try {
      setActionLoading(tagId)
      const response = await fetch('/api/tags/manage', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tagName })
      })

      if (response.ok) {
        await loadTags()
      } else {
        const errorData = await response.json()
        alert(`Failed to delete tag: ${errorData.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Failed to delete tag:', error)
      alert('Failed to delete tag')
    } finally {
      setActionLoading(null)
    }
  }

  const handleCreateTag = async () => {
    if (!newTagName.trim()) return

    try {
      setIsCreating(true)
      const response = await fetch('/api/tags/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTagName.trim()
        })
      })

      if (response.ok) {
        await loadTags()
        setNewTagName('')
      } else {
        const error = await response.text()
        alert(`Failed to create tag: ${error}`)
      }
    } catch (error) {
      console.error('Failed to create tag:', error)
      alert('Failed to create tag')
    } finally {
      setIsCreating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-gray-600">
          <BiLoaderAlt className="w-6 h-6 animate-spin" />
          <span>Loading tags...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Manage Tags</h2>
          
          {/* Create new tag */}
          <div className="flex gap-2 mb-6">
            <input
              type="text"
              placeholder="Enter new tag name..."
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleCreateTag()}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={handleCreateTag}
              disabled={!newTagName.trim() || isCreating}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isCreating ? (
                <BiLoaderAlt className="w-4 h-4 animate-spin" />
              ) : (
                <HiPlus className="w-4 h-4" />
              )}
              Create Tag
            </button>
          </div>
        </div>

        <div className="p-6">
          {tags.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No tags found. Create your first tag above!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {tags.map((tag) => (
                <div
                  key={tag.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center gap-4 flex-1">
                    {editingTag === tag.id ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyPress={(e) => e.key === 'Enter' && handleEditSave(tag.id)}
                          className="flex-1 px-3 py-1 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          autoFocus
                        />
                        <button
                          onClick={() => handleEditSave(tag.id)}
                          disabled={actionLoading === tag.id}
                          className="p-1 text-green-600 hover:bg-green-100 rounded"
                        >
                          {actionLoading === tag.id ? (
                            <BiLoaderAlt className="w-4 h-4 animate-spin" />
                          ) : (
                            <HiCheck className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={handleEditCancel}
                          className="p-1 text-gray-600 hover:bg-gray-200 rounded"
                        >
                          <HiX className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="font-medium text-gray-900">{tag.name}</span>
                        <div className="text-sm text-gray-500">
                          {tag.totalCount} items
                          {tag.photoCount > 0 && ` (${tag.photoCount} photos`}
                          {tag.videoCount > 0 && `, ${tag.videoCount} videos)`}
                          {tag.photoCount > 0 && tag.videoCount === 0 && ')'}
                        </div>
                      </>
                    )}
                  </div>
                  
                  {editingTag !== tag.id && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleEditStart(tag)}
                        className="p-2 text-gray-600 hover:bg-gray-200 rounded transition-colors"
                        title="Edit tag"
                      >
                        <HiPencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(tag.id, tag.name)}
                        disabled={actionLoading === tag.id}
                        className="p-2 text-red-600 hover:bg-red-100 rounded transition-colors disabled:opacity-50"
                        title="Delete tag"
                      >
                        {actionLoading === tag.id ? (
                          <BiLoaderAlt className="w-4 h-4 animate-spin" />
                        ) : (
                          <HiTrash className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}