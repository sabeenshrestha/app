import { NextRequest } from 'next/server'
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3'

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

export async function GET(req: NextRequest) {
  const key = new URL(req.url).searchParams.get('key')
  if (!key) return new Response('Missing key', { status: 400 })
  const obj = await s3.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }))
  const body = obj.Body as any
  return new Response(body, { headers: { 'Content-Type': obj.ContentType || 'image/jpeg', 'Cache-Control': 'public, max-age=3600' } })
}
