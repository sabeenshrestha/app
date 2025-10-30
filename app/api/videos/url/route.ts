import { NextRequest, NextResponse } from 'next/server'
import { getS3Client, S3_BUCKET } from '@/lib/s3'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const key = searchParams.get('key')
  
  if (!key) {
    return NextResponse.json({ error: 'Missing key parameter' }, { status: 400 })
  }

  try {
    const [{ GetObjectCommand }, s3] = await Promise.all([import('@aws-sdk/client-s3'), getS3Client()])
    const command = new GetObjectCommand({ Bucket: S3_BUCKET, Key: key })
    const obj = await s3.send(command)
    
    if (!obj.Body) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 })
    }

    const body = await obj.Body.transformToByteArray()
    const arrayBuffer = (body as Uint8Array).buffer as ArrayBuffer
    const blob = new Blob([arrayBuffer], { type: obj.ContentType || 'video/mp4' })
    
    return new NextResponse(blob, {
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
