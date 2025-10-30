import { NextRequest, NextResponse } from 'next/server'
import { getS3Client, S3_BUCKET, S3_REGION, S3_ENDPOINT } from '@/lib/s3'

export const dynamic = 'force-dynamic'

async function getSdkResources() {
  const [sdk, client] = await Promise.all([import('@aws-sdk/client-s3'), getS3Client()])
  return { ...sdk, client }
}

export async function GET(request: NextRequest) {
  try {
    const key = new URL(request.url).searchParams.get('key')

    if (!key) {
      return new Response('Missing key parameter', { status: 400 })
    }

    if (!S3_BUCKET) {
      console.error('Missing S3 bucket configuration')
      return new Response('S3 bucket not configured', { status: 500 })
    }

    if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
      console.error('Missing AWS credentials')
      return new Response('AWS credentials not configured', { status: 500 })
    }

    const range = request.headers.get('range')
    const { HeadObjectCommand, GetObjectCommand, client } = await getSdkResources()

    let fileSize = 0
    let contentType = 'video/mp4'

    try {
      const head = await client.send(
        new HeadObjectCommand({
          Bucket: S3_BUCKET,
          Key: key,
        }),
      )
      fileSize = head.ContentLength || 0
      contentType = head.ContentType || contentType
    } catch (headError) {
      console.warn('Could not read S3 object metadata:', headError)
    }

    if (range) {
      const ranges = range.replace(/bytes=/, '').split('-')
      const start = parseInt(ranges[0], 10)
      let end = ranges[1] ? parseInt(ranges[1], 10) : undefined

      if (Number.isNaN(start)) {
        return new Response('Invalid range', { status: 400 })
      }

      if (end === undefined) {
        end = start === 0 ? start + 2 * 1024 * 1024 - 1 : start + 1 * 1024 * 1024 - 1
      }

      if (fileSize > 0) {
        end = Math.min(end, fileSize - 1)
      }

      const response = await client.send(
        new GetObjectCommand({
          Bucket: S3_BUCKET,
          Key: key,
          Range: `bytes=${start}-${end}`,
        }),
      )

      if (!response.Body) {
        return new Response('File not found', { status: 404 })
      }

      return new Response(response.Body as any, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${start}-${end}/${fileSize || '*'}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': fileSize ? (end - start + 1).toString() : response.ContentLength?.toString() || '',
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=31536000',
          'X-Content-Type-Options': 'nosniff',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Range',
        },
      })
    }

    const response = await client.send(
      new GetObjectCommand({
        Bucket: S3_BUCKET,
        Key: key,
      }),
    )

    if (!response.Body) {
      return new Response('File not found', { status: 404 })
    }

    return new Response(response.Body as any, {
      status: 200,
      headers: {
        'Accept-Ranges': 'bytes',
        'Content-Length': fileSize ? fileSize.toString() : response.ContentLength?.toString() || '',
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000',
        'X-Content-Type-Options': 'nosniff',
        'Access-Control-Allow-Origin': '*',
      },
    })
  } catch (error) {
    console.error('Streaming error:', error, {
      bucket: S3_BUCKET,
      region: S3_REGION,
      endpoint: S3_ENDPOINT,
    })

    if (error instanceof Error) {
      if (error.message.includes('NoSuchBucket')) {
        return new Response(`S3 bucket "${S3_BUCKET}" not found`, { status: 404 })
      }
      if (error.message.includes('NoSuchKey')) {
        return new Response('Video file not found in S3', { status: 404 })
      }
      if (error.message.includes('AccessDenied')) {
        return new Response('Access denied to S3 bucket', { status: 403 })
      }
      if (error.message.includes('InvalidAccessKeyId')) {
        return new Response('Invalid AWS credentials', { status: 403 })
      }
    }

    return new NextResponse('Internal server error', { status: 500 })
  }
}
