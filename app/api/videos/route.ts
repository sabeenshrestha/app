import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { s3PublicUrl, deleteObject } from '@/lib/s3'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
  const albumId = searchParams.get('albumId')
  const tag = searchParams.get('tag')
  const includeStreamUrls = searchParams.get('includeStreamUrls') !== 'false'  // Default to true for backward compatibility
  const sort = searchParams.get('sort') // 'size' | 'date'
  const order = (searchParams.get('order') || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc'
    const limit = Number(searchParams.get('limit') || 0)
    const offset = Number(searchParams.get('offset') || 0)
    
    const where: any = {}
    
    if (albumId) {
      where.albums = {
        some: { albumId: parseInt(albumId) }
      }
    }
    
    if (tag) {
      where.tags = {
        some: {
          tag: { name: tag }
        }
      }
    }
    
    // Determine ordering
    const orderBy: any = sort === 'size'
      ? { fileSize: order }
      : { takenAt: order }

    const rows = await prisma.video.findMany({
      where,
      orderBy,
      take: limit > 0 ? limit : undefined,
      skip: offset > 0 ? offset : undefined,
      include: { 
        tags: { include: { tag: true } }, 
        albums: { include: { album: true } } 
      } 
    })
    
  const result = rows.map((v: any) => ({
      id: v.id,
      type: 'video',
      keyOriginal: v.keyOriginal,
      keyThumb: v.keyThumb,
      keyPreview: v.keyPreview,
      urls: {
        // Provide both when requested
        ...(includeStreamUrls && {
          // Progressive MP4 via CloudFront (supports Range) when public URL is available
          // Falls back to server streaming endpoint otherwise
          stream: s3PublicUrl(v.keyOriginal) || `/api/videos/stream?key=${encodeURIComponent(v.keyOriginal)}`,
          // Also expose the direct original URL (same as CloudFront when public)
          original: s3PublicUrl(v.keyOriginal) || null,
        }),
        thumb: v.keyThumb ? (s3PublicUrl(v.keyThumb) || `/api/videos/url?key=${encodeURIComponent(v.keyThumb)}`) : null,
        preview: v.keyPreview ? (s3PublicUrl(v.keyPreview) || `/api/videos/url?key=${encodeURIComponent(v.keyPreview)}`) : null,
      },
      width: v.width, 
      height: v.height, 
      duration: v.duration,
      fileSize: v.fileSize,
      lat: v.lat, 
      lng: v.lng, 
      taken_at: v.takenAt,
      createdAt: v.createdAt,
      tags: v.tags?.map((t: any) => ({ id: t.tagId, name: t.tag?.name })) || [],
      albums: v.albums?.map((a: any) => ({ id: a.albumId, title: a.album?.title, description: a.album?.description })) || []
    }))
    
    return NextResponse.json(result)
  } catch (error) {
    console.error('Video API error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch videos', details: error instanceof Error ? error.message : 'Unknown error' }, 
      { status: 500 }
    )
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ids: number[] = await req.json()
    
    // Get the video records before deleting to retrieve S3 keys
    const videos = await prisma.video.findMany({
      where: { id: { in: ids } },
      select: { 
        id: true,
        keyOriginal: true, 
        keyThumb: true, 
        keyPreview: true 
      }
    })
    
    // Delete from database first
    await prisma.video.deleteMany({ where: { id: { in: ids } } })
    
    // Delete from S3
    const deletePromises: Promise<void>[] = []
    for (const video of videos) {
      // Always delete the original
      deletePromises.push(deleteObject(video.keyOriginal))
      
      // Delete thumbnail and preview if they exist
      if (video.keyThumb) {
        deletePromises.push(deleteObject(video.keyThumb))
      }
      if (video.keyPreview) {
        deletePromises.push(deleteObject(video.keyPreview))
      }
    }
    
    // Execute all S3 deletions in parallel
    await Promise.allSettled(deletePromises) // Use allSettled to continue even if some deletions fail
    
    return NextResponse.json({ 
      deleted: ids, 
      s3FilesDeleted: deletePromises.length,
      videosProcessed: videos.length 
    })
  } catch (error) {
    console.error('Video DELETE error:', error)
    return NextResponse.json(
      { error: 'Failed to delete videos', details: error instanceof Error ? error.message : 'Unknown error' }, 
      { status: 500 }
    )
  }
}
