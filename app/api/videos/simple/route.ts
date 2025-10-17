import { NextRequest } from 'next/server'
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

const s3 = new S3Client({ 
  region: process.env.S3_REGION || 'ap-southeast-2', 
  endpoint: process.env.S3_ENDPOINT || undefined, 
  forcePathStyle: !!process.env.S3_ENDPOINT 
})
const S3_BUCKET = process.env.S3_BUCKET_NAME || process.env.S3_BUCKET as string

export async function GET(req: NextRequest) {
  try {
    const key = new URL(req.url).searchParams.get('key')
    if (!key) return new Response('Missing key', { status: 400 })
    
    console.log('Simple video streaming for key:', key)
    
    // Get range header for partial content
    const range = req.headers.get('range')
    
    if (range) {
      console.log('Range request:', range)
      
      // Parse range (e.g., "bytes=0-1023")
      const ranges = range.replace(/bytes=/, '').split('-')
      const start = parseInt(ranges[0], 10)
      const end = ranges[1] ? parseInt(ranges[1], 10) : undefined
      
      // Build S3 range parameter
      let rangeParam = `bytes=${start}-`
      if (end !== undefined) {
        rangeParam += end
      }
      
      const obj = await s3.send(new GetObjectCommand({ 
        Bucket: S3_BUCKET, 
        Key: key,
        Range: rangeParam
      }))
      
      const body = obj.Body as any
      
      return new Response(body, { 
        status: 206, // Partial Content
        headers: { 
          'Content-Type': obj.ContentType || 'video/mp4',
          'Content-Range': obj.ContentRange || `bytes ${start}-${end || ''}/*`,
          'Accept-Ranges': 'bytes',
          'Content-Length': obj.ContentLength?.toString() || '',
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Range',
        } 
      })
    } else {
      // Full file request
      const obj = await s3.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }))
      const body = obj.Body as any
      
      return new Response(body, { 
        headers: { 
          'Content-Type': obj.ContentType || 'video/mp4',
          'Accept-Ranges': 'bytes',
          'Content-Length': obj.ContentLength?.toString() || '',
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Allow-Origin': '*',
        } 
      })
    }
  } catch (error) {
    console.error('Video streaming error:', error)
    return new Response('Video streaming failed', { status: 500 })
  }
}