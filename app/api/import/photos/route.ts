import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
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

export async function POST(req: NextRequest) {
  try {
    // Check if required environment variables are set
    if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY || !process.env.S3_BUCKET_NAME) {
      console.error('Missing required environment variables:', {
        AWS_ACCESS_KEY_ID: !!process.env.AWS_ACCESS_KEY_ID,
        AWS_SECRET_ACCESS_KEY: !!process.env.AWS_SECRET_ACCESS_KEY,
        S3_BUCKET_NAME: !!process.env.S3_BUCKET_NAME,
        AWS_REGION: !!process.env.AWS_REGION,
        S3_REGION: !!process.env.S3_REGION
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
    let continuationToken: string | undefined

    console.log('Starting photo import from S3...')
    console.log('S3 Configuration:', {
      bucket: BUCKET_NAME,
      region: process.env.AWS_REGION || process.env.S3_REGION || 'us-east-1',
      hasAccessKey: !!process.env.AWS_ACCESS_KEY_ID,
      hasSecretKey: !!process.env.AWS_SECRET_ACCESS_KEY
    })

    do {
      // List objects from S3 bucket
      const listCommand = new ListObjectsV2Command({
        Bucket: BUCKET_NAME,
        ContinuationToken: continuationToken,
        MaxKeys: 1000
      })

      console.log('Sending S3 ListObjectsV2 command...')
      const listResponse = await s3Client.send(listCommand)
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

      // Filter for photo files
      const photoExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff', '.tif']
      const photoObjects = listResponse.Contents.filter(obj => {
        if (!obj.Key) return false
        const extension = obj.Key.toLowerCase().substring(obj.Key.lastIndexOf('.'))
        return photoExtensions.includes(extension)
      })

      console.log(`Found ${photoObjects.length} photo files in current batch:`)
      photoObjects.forEach((obj, index) => {
        if (obj.Key) {
          console.log(`  Photo ${index + 1}: ${obj.Key}`)
        }
      })

      // Process photos in batches
      for (const obj of photoObjects) {
        if (!obj.Key) continue

        try {
          // Check if photo already exists in database
          const existingPhoto = await prisma.photo.findUnique({
            where: { keyOriginal: obj.Key }
          })

          if (existingPhoto) {
            console.log(`Photo ${obj.Key} already exists, skipping`)
            continue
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

          // For import, we'll use the original key for all sizes initially
          // These can be updated later when thumbnails are generated
          const newPhoto = await prisma.photo.create({
            data: {
              keyOriginal: obj.Key,
              keyThumb: obj.Key, // Will be updated when thumbnails are generated
              keySm: obj.Key,
              keyMd: obj.Key,
              keyLg: obj.Key,
              width: 0, // Will be updated when image is processed
              height: 0, // Will be updated when image is processed
              takenAt: obj.LastModified || new Date()
            }
          })

          // If we have an album, associate the photo with it
          if (albumId) {
            await prisma.albumPhoto.create({
              data: {
                albumId: albumId,
                photoId: newPhoto.id
              }
            })
            console.log(`Associated photo ${obj.Key} with album ${albumId}`)
          }

          imported++
          console.log(`Imported photo: ${obj.Key}`)
        } catch (error) {
          console.error(`Error importing photo ${obj.Key}:`, error)
          // Continue with next photo instead of failing completely
        }
      }

      continuationToken = listResponse.NextContinuationToken
    } while (continuationToken)

    console.log(`Photo import completed. Imported ${imported} new photos.`)

    return NextResponse.json({
      success: true,
      imported,
      message: `Successfully imported ${imported} new photos from S3`
    })
  } catch (error) {
    console.error('Photo import error:', error)
    
    // Provide more specific error messages
    let errorMessage = 'Failed to import photos from S3'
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