import { NextRequest, NextResponse } from 'next/server'
import { s3 } from '@/lib/s3'
import { GetObjectCommand } from '@aws-sdk/client-s3'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

const S3_BUCKET = process.env.S3_BUCKET_NAME || process.env.S3_BUCKET as string

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const key = searchParams.get('key')
  
  if (!key) {
    return NextResponse.json({ error: 'Missing key parameter' }, { status: 400 })
  }

  try {
    const command = new GetObjectCommand({ Bucket: S3_BUCKET, Key: key })
    const obj = await s3.send(command)
    
    if (!obj.Body) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 })
    }

    const body = await obj.Body.transformToByteArray()
    
    return new NextResponse(Buffer.from(body), {
      headers: {
        'Content-Type': obj.ContentType || 'video/mp4',
        'Content-Length': obj.ContentLength?.toString() || '',
        'Cache-Control': 'public, max-age=31536000',
      },
    })
  } catch (error) {
    console.error('Error fetching video:', error)
    return NextResponse.json({ error: 'Failed to fetch video' }, { status: 500 })
  }
}