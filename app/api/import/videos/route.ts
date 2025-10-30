import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getS3Client, S3_BUCKET } from '@/lib/s3'

async function getSdkResources() {
  const [sdk, client] = await Promise.all([import('@aws-sdk/client-s3'), getS3Client()])
  return { ...sdk, client }
}

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

const BUCKET_NAME = S3_BUCKET || ''

function getExpectedThumbnailKey(videoKey: string): string {
  // Generate expected thumbnail key: video.mp4 -> video_thumb.jpg
  return videoKey.replace(/\.(mp4|avi|mov|wmv|flv|webm|mkv|m4v|3gp|ogv)$/i, '_thumb.jpg')
}

type S3Resources = Awaited<ReturnType<typeof getSdkResources>>

async function checkThumbnailExists(thumbnailKey: string, resources: S3Resources): Promise<boolean> {
  try {
    const { HeadObjectCommand, client } = resources
    const headCommand = new HeadObjectCommand({
      Bucket: BUCKET_NAME,
      Key: thumbnailKey,
    })
    await client.send(headCommand)
    return true
  } catch (error) {
    // If we get an error, the thumbnail doesn't exist
    return false
  }
}

export async function POST(req: NextRequest) {
  try {
    // Check if required environment variables are set
    if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY || !process.env.S3_BUCKET_NAME) {
      console.error('Missing required environment variables:', {
        AWS_ACCESS_KEY_ID: !!process.env.AWS_ACCESS_KEY_ID,
        AWS_SECRET_ACCESS_KEY: !!process.env.AWS_SECRET_ACCESS_KEY,
        S3_BUCKET_NAME: !!process.env.S3_BUCKET_NAME,
        AWS_REGION: !!process.env.AWS_REGION
      })
      return NextResponse.json(
        { 
          error: 'Missing AWS configuration. Please check environment variables.',
          details: 'AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and S3_BUCKET_NAME are required'
        }, 
        { status: 500 }
      )
    }

    let imported = 0
    let thumbnailsFound = 0
    let continuationToken: string | undefined

    console.log('Starting video import from S3...')
    console.log('S3 Configuration:', {
      bucket: BUCKET_NAME,
      region: process.env.AWS_REGION || process.env.S3_REGION || 'us-east-1',
      hasAccessKey: !!process.env.AWS_ACCESS_KEY_ID,
      hasSecretKey: !!process.env.AWS_SECRET_ACCESS_KEY
    })

    const resources = await getSdkResources()
    const { ListObjectsV2Command, client } = resources

    do {
      // List objects from S3 bucket
      const listCommand = new ListObjectsV2Command({
        Bucket: BUCKET_NAME,
        ContinuationToken: continuationToken,
        MaxKeys: 1000
      })

      console.log('Sending S3 ListObjectsV2 command...')
      const listResponse = await client.send(listCommand)
      console.log('S3 response received:', {
        keyCount: listResponse.KeyCount,
        isTruncated: listResponse.IsTruncated,
        hasContents: !!listResponse.Contents
      })
      
      if (!listResponse.Contents) {
        console.log('No contents found in S3 response')
        break
      }

      // Log all found objects for debugging
      console.log('All S3 objects found in this batch:')
      listResponse.Contents.forEach((obj, index) => {
        if (obj.Key) {
          console.log(`  ${index + 1}. ${obj.Key} (${obj.Size} bytes, modified: ${obj.LastModified})`)
        }
      })

      // Filter for video files
      const videoExtensions = ['.mp4', '.avi', '.mov', '.wmv', '.flv', '.webm', '.mkv', '.m4v', '.3gp', '.ogv']
      const videoObjects = listResponse.Contents.filter(obj => {
        if (!obj.Key) return false
        const extension = obj.Key.toLowerCase().substring(obj.Key.lastIndexOf('.'))
        return videoExtensions.includes(extension)
      })

      console.log(`Found ${videoObjects.length} video files in current batch:`)
      videoObjects.forEach((obj, index) => {
        if (obj.Key) {
          console.log(`  Video ${index + 1}: ${obj.Key}`)
        }
      })

      // Process videos in batches
      for (const obj of videoObjects) {
        if (!obj.Key) continue

        try {
          // Check if video already exists in database
          const existingVideo = await prisma.video.findUnique({
            where: { keyOriginal: obj.Key }
          })

          if (existingVideo) {
            console.log(`Video ${obj.Key} already exists, skipping`)
            continue
          }

          // Check if thumbnail exists in S3
          const expectedThumbnailKey = getExpectedThumbnailKey(obj.Key)
          const thumbnailExists = await checkThumbnailExists(expectedThumbnailKey, resources)
          const keyThumb = thumbnailExists ? expectedThumbnailKey : null
          
          if (thumbnailExists) {
            thumbnailsFound++
            console.log(`🖼️  Found existing thumbnail: ${expectedThumbnailKey}`)
          } else {
            console.log(`📷 No thumbnail found for: ${obj.Key}`)
          }

          // Extract folder name from S3 key for album creation
          let albumId: number | null = null
          const keyParts = obj.Key.split('/')
          if (keyParts.length > 1) {
            // File is in a folder, create/find album
            const folderName = keyParts[0] // First part is the folder name
            
            console.log(`Creating/finding album for folder: ${folderName}`)
            
            // Check if album already exists
            let album = await prisma.album.findFirst({
              where: { title: folderName }
            })
            
            if (!album) {
              // Create new album
              album = await prisma.album.create({
                data: { title: folderName }
              })
              console.log(`Created new album: ${folderName} (ID: ${album.id})`)
            } else {
              console.log(`Using existing album: ${folderName} (ID: ${album.id})`)
            }
            
            albumId = album.id
          }

          // Create video record
          const newVideo = await prisma.video.create({
            data: {
              keyOriginal: obj.Key,
              keyThumb: keyThumb, // Use existing thumbnail if found
              keyPreview: null, // Will be updated when preview is generated
              width: null, // Will be updated when video is processed
              height: null, // Will be updated when video is processed
              duration: null, // Will be updated when video is processed
              fileSize: obj.Size || null,
              takenAt: obj.LastModified || new Date()
            }
          })

          // If we have an album, associate the video with it
          if (albumId) {
            await prisma.albumVideo.create({
              data: {
                albumId: albumId,
                videoId: newVideo.id
              }
            })
            console.log(`Associated video ${obj.Key} with album ${albumId}`)
          }

          imported++
          console.log(`Imported video: ${obj.Key}${keyThumb ? ' (with thumbnail)' : ' (no thumbnail)'}`)
        } catch (error) {
          console.error(`Error importing video ${obj.Key}:`, error)
          // Continue with next video instead of failing completely
        }
      }

      continuationToken = listResponse.NextContinuationToken
    } while (continuationToken)

    console.log(`Video import completed. Imported ${imported} new videos (${thumbnailsFound} with existing thumbnails).`)

    return NextResponse.json({
      success: true,
      imported,
      thumbnailsFound,
      message: `Successfully imported ${imported} new videos from S3${thumbnailsFound > 0 ? `, ${thumbnailsFound} with existing thumbnails` : ''}`
    })
  } catch (error) {
    console.error('Video import error:', error)
    
    // Provide more specific error messages
    let errorMessage = 'Failed to import videos from S3'
    let errorDetails = 'Unknown error'
    
    if (error instanceof Error) {
      errorDetails = error.message
      
      // Check for common AWS errors
      if (error.message.includes('The AWS Access Key Id you provided does not exist')) {
        errorMessage = 'Invalid AWS Access Key ID'
        errorDetails = 'Please check your AWS_ACCESS_KEY_ID in the environment variables'
      } else if (error.message.includes('SignatureDoesNotMatch')) {
        errorMessage = 'Invalid AWS Secret Access Key'
        errorDetails = 'Please check your AWS_SECRET_ACCESS_KEY in the environment variables'
      } else if (error.message.includes('NoSuchBucket')) {
        errorMessage = 'S3 Bucket not found'
        errorDetails = `The bucket "${BUCKET_NAME}" does not exist or is not accessible`
      } else if (error.message.includes('AccessDenied')) {
        errorMessage = 'Access denied to S3 bucket'
        errorDetails = 'Please check your AWS permissions for the S3 bucket'
      } else if (error.message.includes('Network')) {
        errorMessage = 'Network connection error'
        errorDetails = 'Please check your internet connection and AWS region settings'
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
