import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { S3Client, ListObjectsV2Command, HeadObjectCommand } from '@aws-sdk/client-s3'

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

export async function POST(req: NextRequest) {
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

    console.log('Starting S3-Database sync...')
    
    let deletedPhotos = 0
    let deletedVideos = 0
    let cleanedAlbums = 0
    let processedFiles = 0

    // Step 1: Get all S3 objects to create a lookup set
    console.log('Fetching all S3 objects...')
    const s3Objects = new Set<string>()
    let continuationToken: string | undefined

    do {
      const listCommand = new ListObjectsV2Command({
        Bucket: BUCKET_NAME,
        ContinuationToken: continuationToken,
        MaxKeys: 1000
      })

      const listResponse = await s3Client.send(listCommand)
      
      if (listResponse.Contents) {
        for (const obj of listResponse.Contents) {
          if (obj.Key) {
            s3Objects.add(obj.Key)
          }
        }
      }

      continuationToken = listResponse.NextContinuationToken
    } while (continuationToken)

    console.log(`Found ${s3Objects.size} objects in S3 bucket`)

    // Step 2: Check photos in database against S3
    console.log('Checking photos in database...')
    const allPhotos = await prisma.photo.findMany({
      select: {
        id: true,
        keyOriginal: true
      }
    })

    console.log(`Found ${allPhotos.length} photos in database`)

    for (const photo of allPhotos) {
      processedFiles++
      
      if (!s3Objects.has(photo.keyOriginal)) {
        console.log(`Photo ${photo.keyOriginal} not found in S3, deleting from database...`)
        
        // Delete photo and all its associations (cascade should handle this)
        await prisma.photo.delete({
          where: { id: photo.id }
        })
        
        deletedPhotos++
        console.log(`Deleted photo: ${photo.keyOriginal}`)
      }
    }

    // Step 3: Check videos in database against S3
    console.log('Checking videos in database...')
    const allVideos = await prisma.video.findMany({
      select: {
        id: true,
        keyOriginal: true
      }
    })

    console.log(`Found ${allVideos.length} videos in database`)

    for (const video of allVideos) {
      processedFiles++
      
      if (!s3Objects.has(video.keyOriginal)) {
        console.log(`Video ${video.keyOriginal} not found in S3, deleting from database...`)
        
        // Delete video and all its associations (cascade should handle this)
        await prisma.video.delete({
          where: { id: video.id }
        })
        
        deletedVideos++
        console.log(`Deleted video: ${video.keyOriginal}`)
      }
    }

    // Step 4: Clean up empty albums
    console.log('Cleaning up empty albums...')
    const emptyAlbums = await prisma.album.findMany({
      where: {
        AND: [
          {
            photos: {
              none: {}
            }
          },
          {
            videos: {
              none: {}
            }
          }
        ]
      }
    })

    for (const album of emptyAlbums) {
      await prisma.album.delete({
        where: { id: album.id }
      })
      cleanedAlbums++
      console.log(`Deleted empty album: ${album.title}`)
    }

    console.log('S3-Database sync completed')

    return NextResponse.json({
      success: true,
      message: `Sync completed successfully`,
      results: {
        processedFiles,
        deletedPhotos,
        deletedVideos,
        cleanedAlbums,
        s3ObjectsFound: s3Objects.size
      }
    })
  } catch (error) {
    console.error('S3-Database sync error:', error)
    
    // Provide more specific error messages
    let errorMessage = 'Failed to sync with S3'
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