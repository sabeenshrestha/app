import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const albums = await prisma.album.findMany({
      include: {
        _count: {
          select: {
            photos: true,
            videos: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    const result = albums.map(album => ({
      id: album.id,
      title: album.title,
      description: album.description,
      createdAt: album.createdAt,
      photoCount: album._count.photos,
      videoCount: album._count.videos,
      totalCount: album._count.photos + album._count.videos
    }))

    return NextResponse.json(result)
  } catch (error) {
    console.error('Albums stats API error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch album stats', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}