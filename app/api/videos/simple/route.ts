import { NextRequest } from 'next/server'
import { getS3Client, S3_BUCKET } from '@/lib/s3'

export const dynamic = 'force-dynamic'

async function getSdkResources() {
  const [sdk, client] = await Promise.all([import('@aws-sdk/client-s3'), getS3Client()])
  return { ...sdk, client }
}

export async function GET(req: NextRequest) {
  try {
    const key = new URL(req.url).searchParams.get('key')
    if (!key) return new Response('Missing key', { status: 400 })

    const range = req.headers.get('range')
    const { GetObjectCommand, client } = await getSdkResources()

    if (range) {
      const ranges = range.replace(/bytes=/, '').split('-')
      const start = parseInt(ranges[0], 10)
      const end = ranges[1] ? parseInt(ranges[1], 10) : undefined
      const rangeParam = `bytes=${start}-${end ?? ''}`

      const obj = await client.send(
        new GetObjectCommand({
          Bucket: S3_BUCKET,
          Key: key,
          Range: rangeParam,
        }),
      )

      return new Response(obj.Body as any, {
        status: 206,
        headers: {
          'Content-Type': obj.ContentType || 'video/mp4',
          'Content-Range': obj.ContentRange || `bytes ${start}-${end ?? ''}/*`,
          'Accept-Ranges': 'bytes',
          'Content-Length': obj.ContentLength?.toString() || '',
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Range',
        },
      })
    }

    const obj = await client.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }))
    return new Response(obj.Body as any, {
      headers: {
        'Content-Type': obj.ContentType || 'video/mp4',
        'Accept-Ranges': 'bytes',
        'Content-Length': obj.ContentLength?.toString() || '',
        'Cache-Control': 'public, max-age=3600',
        'Access-Control-Allow-Origin': '*',
      },
    })
  } catch (error) {
    console.error('Video streaming error:', error)
    return new Response('Video streaming failed', { status: 500 })
  }
}
