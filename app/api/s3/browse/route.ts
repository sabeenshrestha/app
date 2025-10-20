import { NextRequest, NextResponse } from 'next/server'
import { S3Client, ListObjectsV2Command } from '@aws-sdk/client-s3'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

// Initialize S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION || process.env.S3_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ''
  }
})

const BUCKET_NAME = process.env.S3_BUCKET_NAME || ''

export async function GET(req: NextRequest) {
  try {
    // Check if required environment variables are set
    if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY || !process.env.S3_BUCKET_NAME) {
      return NextResponse.json(
        { 
          error: 'Missing AWS configuration. Please check environment variables.',
          details: 'AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and S3_BUCKET_NAME are required'
        }, 
        { status: 500 }
      )
    }

    const { searchParams } = new URL(req.url)
    const prefix = searchParams.get('prefix') || ''
    const maxKeys = parseInt(searchParams.get('maxKeys') || '1000')

    console.log('Browsing S3 bucket:', BUCKET_NAME, 'with prefix:', prefix)

    // List objects from S3 bucket
    const listCommand = new ListObjectsV2Command({
      Bucket: BUCKET_NAME,
      Prefix: prefix,
      MaxKeys: maxKeys,
      Delimiter: '/' // This helps organize by "folders"
    })

    const listResponse = await s3Client.send(listCommand)
    
    // Organize results
    const folders = (listResponse.CommonPrefixes || []).map(cp => ({
      name: cp.Prefix?.replace(prefix, '').replace('/', '') || '',
      type: 'folder',
      fullPath: cp.Prefix || ''
    }))

    const files = (listResponse.Contents || []).map(obj => ({
      name: obj.Key?.replace(prefix, '') || '',
      type: 'file',
      fullPath: obj.Key || '',
      size: obj.Size || 0,
      lastModified: obj.LastModified?.toISOString() || '',
      extension: obj.Key ? obj.Key.toLowerCase().substring(obj.Key.lastIndexOf('.')) : ''
    })).filter(file => file.name !== '') // Filter out the prefix itself

    const result = {
      success: true,
      bucket: BUCKET_NAME,
      prefix: prefix,
      folders: folders,
      files: files,
      totalFolders: folders.length,
      totalFiles: files.length,
      isTruncated: listResponse.IsTruncated || false
    }

    console.log('S3 browse results:', {
      folders: folders.length,
      files: files.length,
      isTruncated: result.isTruncated
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error('S3 browse error:', error)
    
    // Provide more specific error messages
    let errorMessage = 'Failed to browse S3 bucket'
    let errorDetails = 'Unknown error'
    
    if (error instanceof Error) {
      errorDetails = error.message
      
      // Check for common AWS errors
      if (error.message.includes('NoSuchBucket')) {
        errorMessage = 'S3 Bucket not found'
        errorDetails = `The bucket "${BUCKET_NAME}" does not exist or is not accessible`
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
        details: errorDetails
      }, 
      { status: 500 }
    )
  }
}