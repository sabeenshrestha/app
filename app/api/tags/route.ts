import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

export async function GET(){
  const rows = await prisma.tag.findMany({ 
    orderBy: { name: 'asc' },
    include: {
      _count: {
        select: {
          photos: true,
          videos: true
        }
      }
    }
  })
  
  // Transform the data to include counts
  const tagsWithCounts = rows.map(tag => ({
    id: tag.id,
    name: tag.name,
    photoCount: tag._count.photos,
    videoCount: tag._count.videos,
    totalCount: tag._count.photos + tag._count.videos
  }))
  
  return NextResponse.json(tagsWithCounts)
}

export async function POST(req: NextRequest) {
  try {
    const { tagName, mediaIds, mediaType } = await req.json()
    
    if (!tagName || !mediaIds || !Array.isArray(mediaIds) || mediaIds.length === 0) {
      return NextResponse.json(
        { error: 'Tag name and media IDs are required' }, 
        { status: 400 }
      )
    }

    // Create or find the tag
    const tag = await prisma.tag.upsert({
      where: { name: tagName },
      create: { name: tagName },
      update: {}
    })

    // Apply tag to media items
    if (mediaType === 'video' || !mediaType) {
      // Apply to videos
      const videoIds = mediaIds
      await Promise.all(
        videoIds.map(async (videoId: number) => {
          await prisma.videoTag.upsert({
            where: { videoId_tagId: { videoId, tagId: tag.id } },
            create: { videoId, tagId: tag.id },
            update: {}
          })
        })
      )
    }

    if (mediaType === 'photo' || !mediaType) {
      // Apply to photos
      const photoIds = mediaIds
      await Promise.all(
        photoIds.map(async (photoId: number) => {
          await prisma.photoTag.upsert({
            where: { photoId_tagId: { photoId, tagId: tag.id } },
            create: { photoId, tagId: tag.id },
            update: {}
          })
        })
      )
    }

    return NextResponse.json({ 
      success: true, 
      tag,
      appliedToCount: mediaIds.length 
    })
  } catch (error) {
    console.error('Tag application error:', error)
    return NextResponse.json(
      { error: 'Failed to apply tag', details: error instanceof Error ? error.message : 'Unknown error' }, 
      { status: 500 }
    )
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { tagName, mediaIds, mediaType } = await req.json()
    
    if (!tagName || !mediaIds || !Array.isArray(mediaIds) || mediaIds.length === 0) {
      return NextResponse.json(
        { error: 'Tag name and media IDs are required' }, 
        { status: 400 }
      )
    }

    // Find the tag
    const tag = await prisma.tag.findUnique({
      where: { name: tagName }
    })

    if (!tag) {
      return NextResponse.json(
        { error: 'Tag not found' }, 
        { status: 404 }
      )
    }

    // Remove tag from media items
    if (mediaType === 'video' || !mediaType) {
      // Remove from videos
      const videoIds = mediaIds
      await Promise.all(
        videoIds.map(async (videoId: number) => {
          await prisma.videoTag.deleteMany({
            where: { videoId, tagId: tag.id }
          })
        })
      )
    }

    if (mediaType === 'photo' || !mediaType) {
      // Remove from photos
      const photoIds = mediaIds
      await Promise.all(
        photoIds.map(async (photoId: number) => {
          await prisma.photoTag.deleteMany({
            where: { photoId, tagId: tag.id }
          })
        })
      )
    }

    return NextResponse.json({ 
      success: true, 
      tag,
      removedFromCount: mediaIds.length 
    })
  } catch (error) {
    console.error('Tag removal error:', error)
    return NextResponse.json(
      { error: 'Failed to remove tag', details: error instanceof Error ? error.message : 'Unknown error' }, 
      { status: 500 }
    )
  }
}
