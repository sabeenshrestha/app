import type { S3Client } from '@aws-sdk/client-s3'

const S3_REGION = process.env.AWS_REGION || process.env.S3_REGION || 'ap-southeast-2'
const S3_BUCKET = (process.env.S3_BUCKET_NAME || process.env.S3_BUCKET || '') as string
const S3_ENDPOINT = process.env.S3_ENDPOINT
const CLOUDFRONT_URL = process.env.CLOUDFRONT_URL
const S3_PUBLIC = (process.env.S3_PUBLIC || '0') === '1'

let s3ClientPromise: Promise<S3Client> | null = null

async function loadSdk() {
  return import('@aws-sdk/client-s3')
}

export async function getS3Client(): Promise<S3Client> {
  if (!s3ClientPromise) {
    s3ClientPromise = (async () => {
      const { S3Client } = await loadSdk()
      return new S3Client({
        region: S3_REGION,
        endpoint: S3_ENDPOINT || undefined,
        forcePathStyle: !!S3_ENDPOINT,
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
        },
      })
    })()
  }

  return s3ClientPromise
}

export function s3PublicUrl(key: string) {
  if (!S3_PUBLIC) return ''
  // Prefer CloudFront for public delivery if configured
  if (CLOUDFRONT_URL) return `${CLOUDFRONT_URL.replace(/\/$/, '')}/${key}`
  // Fallback to custom S3-compatible endpoint (path-style)
  if (S3_ENDPOINT) return `${S3_ENDPOINT.replace(/\/$/, '')}/${S3_BUCKET}/${key}`
  // Default to AWS S3 virtual-hosted–style URL
  return `https://${S3_BUCKET}.s3.${S3_REGION}.amazonaws.com/${key}`
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  const [{ PutObjectCommand }, s3] = await Promise.all([loadSdk(), getS3Client()])
  await s3.send(new PutObjectCommand({ Bucket: S3_BUCKET, Key: key, Body: body, ContentType: contentType, ACL: S3_PUBLIC ? 'public-read' : undefined }))
}

export async function getObject(key: string): Promise<Buffer | null> {
  try {
    const [{ GetObjectCommand }, s3] = await Promise.all([loadSdk(), getS3Client()])
    const response = await s3.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }))
    if (response.Body) {
      const chunks: Uint8Array[] = []
      const stream = response.Body as any

      if (stream.transformToByteArray) {
        const byteArray = await stream.transformToByteArray()
        return Buffer.from(byteArray)
      }

      for await (const chunk of stream) {
        chunks.push(chunk)
      }
      return Buffer.concat(chunks)
    }
    return null
  } catch (error) {
    console.error('Error getting object from S3:', error)
    return null
  }
}

export async function deleteObject(key: string) {
  const [{ DeleteObjectCommand }, s3] = await Promise.all([loadSdk(), getS3Client()])
  await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: key }))
}

export async function headObject(key: string): Promise<boolean> {
  const [{ HeadObjectCommand }, s3] = await Promise.all([loadSdk(), getS3Client()])
  try {
    await s3.send(new HeadObjectCommand({ Bucket: S3_BUCKET, Key: key }))
    return true
  } catch {
    return false
  }
}

export { S3_REGION, S3_BUCKET, S3_ENDPOINT, S3_PUBLIC, CLOUDFRONT_URL }
