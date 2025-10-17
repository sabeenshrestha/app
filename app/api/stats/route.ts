import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const tag = searchParams.get('tag') ?? undefined
    const albumId = searchParams.get('album_id') ? Number(searchParams.get('album_id')) : undefined

    const where: any = {}
    if (tag) {
      where.tags = { some: { tag: { name: { equals: tag } } } }
    }
    if (albumId) {
      where.albums = { some: { albumId } }
    }

    // Get counts in parallel for better performance
    const [photoCount, videoCount] = await Promise.all([
      prisma.photo.count({ where }),
      prisma.video.count({ where })
    ])

    return NextResponse.json({
      photos: photoCount,
      videos: videoCount,
      total: photoCount + videoCount
    })
  } catch (error) {
    console.error('Stats API error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch stats', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}