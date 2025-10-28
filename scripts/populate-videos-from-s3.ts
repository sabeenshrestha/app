#!/usr/bin/env tsx
import { config } from 'dotenv'
import { S3Client, ListObjectsV2Command, HeadObjectCommand } from '@aws-sdk/client-s3'
import { PrismaClient } from '@prisma/client'
import path from 'path'

// Load environment variables from .env file
config()

const prisma = new PrismaClient()

const S3_REGION = process.env.S3_REGION || 'ap-southeast-2'
const S3_BUCKET = process.env.S3_BUCKET as string
const S3_ENDPOINT = process.env.S3_ENDPOINT

const s3 = new S3Client({
  region: S3_REGION,
  endpoint: S3_ENDPOINT || undefined,
  forcePathStyle: !!S3_ENDPOINT,
})

function isVideoFile(key: string): boolean {
  const ext = path.extname(key).toLowerCase()
  return ['.mp4', '.mov', '.avi', '.mkv', '.webm'].includes(ext)
}

function getExpectedThumbnailKey(videoKey: string): string {
  // Generate expected thumbnail key: video.mp4 -> video_thumb.jpg
  return videoKey.replace(/\.(mp4|mov|avi|mkv|webm)$/i, '_thumb.jpg')
}

async function checkThumbnailExists(thumbnailKey: string): Promise<boolean> {
  try {
    const headCommand = new HeadObjectCommand({
      Bucket: S3_BUCKET,
      Key: thumbnailKey
    })
    await s3.send(headCommand)
    return true
  } catch (error) {
    // If we get an error, the thumbnail doesn't exist
    return false
  }
}

function extractVideoMetadata(key: string, fileSize?: number): {
  albumTitle?: string
  takenAt?: Date
  fileSize?: number
} {
  // Extract album from path structure like "collection.1/video.mp4"
  const pathParts = key.split('/')
  let albumTitle: string | undefined
  
  if (pathParts.length >= 2) {
    albumTitle = pathParts[0].replace(/\.$/, '') // Remove trailing dot from "collection.1"
  }
  
  // Try to extract timestamp from filename
  const filename = path.basename(key)
  let takenAt: Date | undefined
  
  // Handle different timestamp formats
  const timestampPatterns = [
    /^(\d{13})/, // 13-digit timestamp
    /(\d{4}-\d{2}-\d{2}-\d{6})/, // 2023-02-25-144330
    /(\d{8}_\d{6})/, // 20230211_111349
    /(\d{4}-\d{2}-\d{2})/, // 2023-02-25
  ]
  
  for (const pattern of timestampPatterns) {
    const match = filename.match(pattern)
    if (match) {
      const timestampStr = match[1]
      
      if (timestampStr.length === 13) {
        // Unix timestamp in milliseconds
        takenAt = new Date(parseInt(timestampStr))
      } else if (timestampStr.includes('-') && timestampStr.length > 10) {
        // Format: 2023-02-25-144330
        const [datePart, timePart] = timestampStr.split('-').slice(0, 3).join('-').split('-')
        const date = datePart.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')
        const time = timePart ? timePart.replace(/(\d{2})(\d{2})(\d{2})/, '$1:$2:$3') : '00:00:00'
        takenAt = new Date(`${date}T${time}`)
      } else if (timestampStr.includes('_')) {
        // Format: 20230211_111349
        const [datePart, timePart] = timestampStr.split('_')
        const date = datePart.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')
        const time = timePart.replace(/(\d{2})(\d{2})(\d{2})/, '$1:$2:$3')
        takenAt = new Date(`${date}T${time}`)
      } else if (timestampStr.includes('-')) {
        // Format: 2023-02-25
        takenAt = new Date(timestampStr)
      }
      
      break
    }
  }
  
  return { albumTitle, takenAt, fileSize }
}

async function getVideoFileSize(key: string): Promise<number | undefined> {
  try {
    const headCommand = new HeadObjectCommand({
      Bucket: S3_BUCKET,
      Key: key
    })
    const response = await s3.send(headCommand)
    return response.ContentLength
  } catch (error) {
    console.warn(`Could not get file size for ${key}:`, error)
    return undefined
  }
}

async function populateVideosFromS3() {
  console.log('🎬 Scanning S3 bucket for video files...')
  
  try {
    let continuationToken: string | undefined
    let totalVideos = 0
    let addedVideos = 0
    let skippedVideos = 0
    
    do {
      const listCommand = new ListObjectsV2Command({
        Bucket: S3_BUCKET,
        ContinuationToken: continuationToken,
        MaxKeys: 100 // Process in batches
      })
      
      const response = await s3.send(listCommand)
      const objects = response.Contents || []
      
      // Filter for video files
      const videoFiles = objects
        .filter(obj => obj.Key && isVideoFile(obj.Key))
        .map(obj => ({
          key: obj.Key!,
          size: obj.Size,
          lastModified: obj.LastModified
        }))
      
      totalVideos += videoFiles.length
      console.log(`📁 Found ${videoFiles.length} video files in this batch`)
      
      for (const videoFile of videoFiles) {
        try {
          // Check if video already exists
          const existing = await prisma.video.findFirst({
            where: { keyOriginal: videoFile.key }
          })
          
          if (existing) {
            console.log(`⏭️  Skipping existing: ${videoFile.key}`)
            skippedVideos++
            continue
          }
          
          const { albumTitle, takenAt, fileSize } = extractVideoMetadata(videoFile.key, videoFile.size)
          
          // Get detailed file size if not available
          const actualFileSize = fileSize || videoFile.size || await getVideoFileSize(videoFile.key)
          
          // Check if thumbnail exists in S3
          const expectedThumbnailKey = getExpectedThumbnailKey(videoFile.key)
          const thumbnailExists = await checkThumbnailExists(expectedThumbnailKey)
          const keyThumb = thumbnailExists ? expectedThumbnailKey : null
          
          if (thumbnailExists) {
            console.log(`🖼️  Found existing thumbnail: ${expectedThumbnailKey}`)
          } else {
            console.log(`📷 No thumbnail found for: ${videoFile.key} (expected: ${expectedThumbnailKey})`)
          }
          
          // Create or find album if albumTitle exists
          let album: { id: number } | undefined
          if (albumTitle) {
            album = await prisma.album.upsert({
              where: { title: albumTitle },
              create: { title: albumTitle, description: `Album for ${albumTitle}` },
              update: {}
            })
          }
          
          // Create video record
          const video = await prisma.video.create({
            data: {
              keyOriginal: videoFile.key,
              keyThumb: keyThumb, // Use existing thumbnail if found
              keyPreview: null, // We'll create preview versions later if needed
              width: null, // We'll extract this from video metadata later
              height: null,
              duration: null, // We'll extract this from video metadata later
              fileSize: actualFileSize,
              takenAt: takenAt,
              albums: album ? {
                create: [{ albumId: album.id }]
              } : undefined
            }
          })
          
          console.log(`✅ Added: ${videoFile.key} (ID: ${video.id}, Size: ${actualFileSize ? Math.round(actualFileSize/1024) + 'KB' : 'unknown'}${keyThumb ? ', Thumbnail: ✅' : ', Thumbnail: ❌'})`)
          addedVideos++
          
        } catch (error) {
          console.error(`❌ Error processing ${videoFile.key}:`, error)
        }
      }
      
      continuationToken = response.NextContinuationToken
      
    } while (continuationToken)
    
    console.log(`\n🎉 Video import completed!`)
    console.log(`📹 Total videos found: ${totalVideos}`)
    console.log(`✅ Added: ${addedVideos} videos`)
    console.log(`⏭️  Skipped: ${skippedVideos} existing videos`)
    
    // Show thumbnail statistics
    if (addedVideos > 0) {
      const videosWithThumbnails = await prisma.video.count({
        where: {
          AND: [
            { keyThumb: { not: null } },
            { keyThumb: { not: '' } }
          ]
        }
      })
      const totalVideosInDb = await prisma.video.count()
      const thumbnailCoverage = Math.round((videosWithThumbnails / totalVideosInDb) * 100)
      
      console.log(`\n🖼️  Thumbnail Statistics:`)
      console.log(`   Total videos in database: ${totalVideosInDb}`)
      console.log(`   Videos with thumbnails: ${videosWithThumbnails}`)
      console.log(`   Thumbnail coverage: ${thumbnailCoverage}%`)
    }
    
    // Show album statistics
    const albums = await prisma.album.findMany({
      include: {
        videos: true,
        _count: {
          select: { videos: true }
        }
      }
    })
    
    console.log(`\n📁 Albums with videos:`)
    albums.filter(album => album._count.videos > 0).forEach(album => {
      console.log(`   ${album.title}: ${album._count.videos} videos`)
    })
    
  } catch (error) {
    console.error('❌ Error scanning S3 for videos:', error)
  } finally {
    await prisma.$disconnect()
  }
}

// Run the script
populateVideosFromS3().catch(console.error)