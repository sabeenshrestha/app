import { NextRequest, NextResponse } from 'next/server'
import { S3Client, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

const s3 = new S3Client({ 
  region: process.env.AWS_REGION || process.env.S3_REGION || 'ap-southeast-2', 
  endpoint: process.env.S3_ENDPOINT || undefined, 
  forcePathStyle: !!process.env.S3_ENDPOINT,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ''
  }
})
const S3_BUCKET = process.env.S3_BUCKET_NAME || process.env.S3_BUCKET as string

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const key = searchParams.get('key')
    
    console.log('Video streaming request for key:', key)
    console.log('S3 Configuration:', {
      bucket: S3_BUCKET,
      region: process.env.AWS_REGION || process.env.S3_REGION || 'ap-southeast-2',
      endpoint: process.env.S3_ENDPOINT,
      hasAccessKey: !!process.env.AWS_ACCESS_KEY_ID,
      hasSecretKey: !!process.env.AWS_SECRET_ACCESS_KEY
    })
    
    if (!key) {
      return new Response('Missing key parameter', { status: 400 })
    }

    if (!S3_BUCKET) {
      console.error('Missing S3_BUCKET_NAME environment variable')
      return new Response('S3 bucket not configured', { status: 500 })
    }

    if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
      console.error('Missing AWS credentials')
      return new Response('AWS credentials not configured', { status: 500 })
    }

    // Get range header for partial content requests
    const range = request.headers.get('range')
    
    // YouTube/Vimeo optimization: Get file metadata for smart chunking
    let fileSize: number
    let contentType: string
    
    try {
      // Get file metadata efficiently
      const headCommand = new HeadObjectCommand({
        Bucket: S3_BUCKET,
        Key: key,
      })
      
      console.log('Getting metadata for bucket:', S3_BUCKET, 'key:', key)
      const headResponse = await s3.send(headCommand)
      fileSize = headResponse.ContentLength || 0
      contentType = headResponse.ContentType || 'video/mp4'
      
      console.log(`File info - Size: ${fileSize} bytes, Type: ${contentType}`)
    } catch (headError) {
      console.error('Could not get file metadata:', headError)
      // For now, let's try without metadata and let the video request provide size info
      fileSize = 0
      contentType = 'video/mp4'
    }
    
    if (range) {
      console.log('Range request:', range, 'for file size:', fileSize)
      
      // Parse range header (e.g., "bytes=0-1023")
      const ranges = range.replace(/bytes=/, '').split('-')
      const start = parseInt(ranges[0], 10)
      let end = ranges[1] ? parseInt(ranges[1], 10) : undefined
      
      // YouTube optimization: Smart chunk sizing for video start
      if (end === undefined) {
        if (start === 0) {
          // First request: get enough for video headers + some data (YouTube uses ~1-2MB)
          end = Math.min(start + (2 * 1024 * 1024) - 1, fileSize - 1) // 2MB chunk
          console.log('Optimized first chunk:', start, '-', end)
        } else {
          // Subsequent requests: smaller adaptive chunks
          end = Math.min(start + (1 * 1024 * 1024) - 1, fileSize - 1) // 1MB chunks
        }
      }
      
      // Ensure end doesn't exceed file size
      end = Math.min(end, fileSize - 1)
      
      const command = new GetObjectCommand({
        Bucket: S3_BUCKET,
        Key: key,
        Range: `bytes=${start}-${end}`,
      })

      console.log('Requesting range:', `bytes=${start}-${end}`)
      const response = await s3.send(command)
      
      if (!response.Body) {
        return new Response('File not found', { status: 404 })
      }

      // Convert stream to response
      const stream = response.Body as any
      
      return new Response(stream, {
        status: 206, // Partial Content
        headers: {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': (end - start + 1).toString(),
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=31536000', // Cache for 1 year
          // Additional headers for video optimization
          'X-Content-Type-Options': 'nosniff',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Range',
        },
      })
    } else {
      // Full file request (fallback)
      const command = new GetObjectCommand({
        Bucket: S3_BUCKET,
        Key: key,
      })

      console.log('Requesting full file')
      const response = await s3.send(command)
      
      if (!response.Body) {
        return new Response('File not found', { status: 404 })
      }

      const stream = response.Body as any
      
      return new Response(stream, {
        status: 200,
        headers: {
          'Accept-Ranges': 'bytes',
          'Content-Length': fileSize.toString(),
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=31536000',
          'X-Content-Type-Options': 'nosniff',
          'Access-Control-Allow-Origin': '*',
        },
      })
    }
  } catch (error) {
    console.error('Streaming error:', error)
    
    // Provide more specific error messages
    if (error instanceof Error) {
      console.error('Error details:', error.message)
      
      if (error.message.includes('NoSuchBucket')) {
        return new Response(`S3 bucket "${S3_BUCKET}" not found`, { status: 404 })
      } else if (error.message.includes('NoSuchKey')) {
        return new Response('Video file not found in S3', { status: 404 })
      } else if (error.message.includes('AccessDenied')) {
        return new Response('Access denied to S3 bucket', { status: 403 })
      } else if (error.message.includes('InvalidAccessKeyId')) {
        return new Response('Invalid AWS credentials', { status: 403 })
      }
    }
    
    return new Response('Internal server error', { status: 500 })
  }
}