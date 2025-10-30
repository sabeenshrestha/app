import { NextRequest, NextResponse } from 'next/server'
import { getS3Client, S3_BUCKET } from '@/lib/s3'

export const dynamic = 'force-dynamic'

async function getSdkResources() {
  const [sdk, client] = await Promise.all([import('@aws-sdk/client-s3'), getS3Client()])
  return { ...sdk, client }
}

export async function GET(req: NextRequest) {
  try {
    if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY || !S3_BUCKET) {
      return NextResponse.json(
        {
          error: 'Missing AWS configuration. Please check environment variables.',
          details: 'AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and S3_BUCKET_NAME are required',
        },
        { status: 500 },
      )
    }

    const { searchParams } = new URL(req.url)
    const prefix = searchParams.get('prefix') || ''
    const maxKeys = parseInt(searchParams.get('maxKeys') || '1000', 10)

    const { ListObjectsV2Command, client } = await getSdkResources()

    const listResponse = await client.send(
      new ListObjectsV2Command({
        Bucket: S3_BUCKET,
        Prefix: prefix,
        MaxKeys: maxKeys,
        Delimiter: '/',
      }),
    )

    const folders = (listResponse.CommonPrefixes || []).map((cp) => ({
      name: cp.Prefix?.replace(prefix, '').replace('/', '') || '',
      type: 'folder' as const,
      fullPath: cp.Prefix || '',
    }))

    const files = (listResponse.Contents || [])
      .map((obj) => ({
        name: obj.Key?.replace(prefix, '') || '',
        type: 'file' as const,
        fullPath: obj.Key || '',
        size: obj.Size || 0,
        lastModified: obj.LastModified?.toISOString() || '',
        extension: obj.Key ? obj.Key.toLowerCase().substring(obj.Key.lastIndexOf('.')) : '',
      }))
      .filter((file) => file.name !== '')

    return NextResponse.json({
      success: true,
      bucket: S3_BUCKET,
      prefix,
      folders,
      files,
      totalFolders: folders.length,
      totalFiles: files.length,
      isTruncated: listResponse.IsTruncated || false,
    })
  } catch (error) {
    console.error('S3 browse error:', error)

    let errorMessage = 'Failed to browse S3 bucket'
    let errorDetails = 'Unknown error'

    if (error instanceof Error) {
      errorDetails = error.message
      if (error.message.includes('NoSuchBucket')) {
        errorMessage = 'S3 Bucket not found'
        errorDetails = `The bucket "${S3_BUCKET}" does not exist or is not accessible`
      } else if (error.message.includes('AccessDenied')) {
        errorMessage = 'Access denied to S3 bucket'
        errorDetails = 'Please check your AWS permissions for the S3 bucket'
      } else if (error.message.includes('InvalidAccessKeyId')) {
        errorMessage = 'Invalid AWS credentials'
        errorDetails = 'Please check your AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY'
      }
    }

    return NextResponse.json(
      {
        error: errorMessage,
        details: errorDetails,
      },
      { status: 500 },
    )
  }
}
