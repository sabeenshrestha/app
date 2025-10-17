'use client'
import { useRef, useState } from 'react'
import { HiUpload, HiPhotograph, HiTag, HiFolder, HiCheck } from 'react-icons/hi'
import { BiLoaderAlt } from 'react-icons/bi'

export default function Uploader({ onUpload }:{ onUpload:(files:File[], tagCsv:string, albumTitle:string)=>Promise<void> }){
  const inputRef = useRef<HTMLInputElement>(null)
  const [tagCsv, setTagCsv] = useState('')
  const [albumTitle, setAlbumTitle] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)

  const choose = () => inputRef.current?.click()
  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => setFiles(Array.from(e.target.files || []))

  const send = async () => {
    if (files.length && !uploading) {
      setUploading(true)
      try {
        await onUpload(files, tagCsv, albumTitle)
        setFiles([]); setTagCsv(''); setAlbumTitle('')
      } finally {
        setUploading(false)
      }
    }
  }

  return (
    <div className="border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
      <div className="flex items-center gap-3 flex-wrap">
        <button 
          className="border border-blue-200 text-blue-600 rounded-lg px-4 py-2 hover:bg-blue-50 transition-colors flex items-center gap-2 text-sm" 
          onClick={choose}
        >
          <HiPhotograph className="w-4 h-4" />
          Choose Photos
        </button>
        
        <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={handleFiles} />
        
        <div className="relative flex-1 min-w-0">
          <HiTag className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input 
            value={tagCsv} 
            onChange={e=>setTagCsv(e.target.value)} 
            placeholder="Tags: beach, family, vacation" 
            className="w-full border border-gray-200 rounded-lg pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" 
          />
        </div>
        
        <div className="relative">
          <HiFolder className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input 
            value={albumTitle} 
            onChange={e=>setAlbumTitle(e.target.value)} 
            placeholder="Album Title (optional)" 
            className="border border-gray-200 rounded-lg pl-10 pr-3 py-2 text-sm w-48 focus:outline-none focus:ring-2 focus:ring-blue-500" 
          />
        </div>
        
        <button 
          onClick={send} 
          disabled={!files.length || uploading}
          className="bg-blue-500 text-white rounded-lg px-4 py-2 hover:bg-blue-600 transition-colors flex items-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {uploading ? (
            <>
              <BiLoaderAlt className="w-4 h-4 animate-spin" />
              Uploading...
            </>
          ) : (
            <>
              <HiUpload className="w-4 h-4" />
              Upload
            </>
          )}
        </button>
      </div>
      
      {files.length > 0 && (
        <div className="flex items-center gap-2 text-sm text-green-600 mt-3 bg-green-50 px-3 py-2 rounded-lg">
          <HiCheck className="w-4 h-4" />
          {files.length} file{files.length > 1 ? 's' : ''} ready to upload
        </div>
      )}
    </div>
  )
}
