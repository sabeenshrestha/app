import { NextRequest, NextResponse } from 'next/server'
import { getS3Client, S3_BUCKET } from '@/lib/s3'

export const dynamic = 'force-dynamic'

async function readBody(body: any): Promise<Buffer> {
  if (!body) {
    return Buffer.alloc(0)
  }

  if (body.transformToByteArray) {
    const bytes = await body.transformToByteArray()
    return Buffer.from(bytes)
  }

  const chunks: Uint8Array[] = []
  for await (const chunk of body as AsyncIterable<Uint8Array>) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

export async function GET(req: NextRequest) {
  const key = new URL(req.url).searchParams.get('key')
  if (!key) {
    return NextResponse.json({ error: 'Missing key parameter' }, { status: 400 })
  }

  try {
    const [{ GetObjectCommand }, s3] = await Promise.all([import('@aws-sdk/client-s3'), getS3Client()])
    const response = await s3.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }))

    if (!response.Body) {
      return NextResponse.json({ error: 'Photo not found' }, { status: 404 })
    }

    const photoBuffer = await readBody(response.Body)
    // Convert Buffer to a proper ArrayBuffer slice for Blob compatibility
    const arrayBuffer = photoBuffer.buffer.slice(
      photoBuffer.byteOffset,
      photoBuffer.byteOffset + photoBuffer.byteLength
    ) as ArrayBuffer
    const blob = new Blob([arrayBuffer], { type: response.ContentType || 'image/jpeg' })

    return new NextResponse(blob, {
      headers: {
        'Content-Type': response.ContentType || 'image/jpeg',
        'Content-Length': response.ContentLength?.toString() || '',
        'Cache-Control': 'public, max-age=3600',
      },
    })
  } catch (error) {
    console.error('Error fetching photo from S3:', error)
    return NextResponse.json({ error: 'Failed to fetch photo' }, { status: 500 })
  }
}
