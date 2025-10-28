#!/usr/bin/env node

const { PrismaClient } = require('@prisma/client')
const { getObject, putObject } = require('../lib/s3')
const ffmpeg = require('fluent-ffmpeg')
const fs = require('fs')
const path = require('path')
const os = require('os')

const prisma = new PrismaClient()

// Configuration
const THUMBNAIL_WIDTH = 320
const THUMBNAIL_HEIGHT = 240
const THUMBNAIL_QUALITY = 80

async function generateVideoThumbnail(inputBuffer, outputPath) {
  return new Promise((resolve, reject) => {
    // Create a temporary input file
    const tempInputPath = path.join(os.tmpdir(), `temp_video_${Date.now()}.mp4`)
    
    try {
      // Write buffer to temporary file
      fs.writeFileSync(tempInputPath, inputBuffer)
      
      ffmpeg(tempInputPath)
        .screenshots({
          timestamps: ['00:00:02'], // Take screenshot at 2 seconds
          filename: path.basename(outputPath),
          folder: path.dirname(outputPath),
          size: `${THUMBNAIL_WIDTH}x${THUMBNAIL_HEIGHT}`
        })
        .on('end', () => {
          // Clean up temp input file
          try {
            fs.unlinkSync(tempInputPath)
          } catch (e) {
            console.warn('Failed to clean up temp file:', e.message)
          }
          resolve(outputPath)
        })
        .on('error', (err) => {
          // Clean up temp input file
          try {
            fs.unlinkSync(tempInputPath)
          } catch (e) {
            console.warn('Failed to clean up temp file:', e.message)
          }
          reject(err)
        })
    } catch (error) {
      reject(error)
    }
  })
}

async function processVideoThumbnails() {
  console.log('🎬 Starting video thumbnail generation...')
  
  try {
    // Get all videos that don't have thumbnails
    const videos = await prisma.video.findMany({
      where: {
        OR: [
          { keyThumb: null },
          { keyThumb: '' }
        ]
      },
      select: {
        id: true,
        keyOriginal: true,
        keyThumb: true
      }
    })

    console.log(`📊 Found ${videos.length} videos without thumbnails`)

    if (videos.length === 0) {
      console.log('✅ All videos already have thumbnails!')
      return
    }

    let successCount = 0
    let errorCount = 0

    for (let i = 0; i < videos.length; i++) {
      const video = videos[i]
      console.log(`\n🔄 Processing video ${i + 1}/${videos.length}: ${video.keyOriginal}`)

      try {
        // Download video from S3
        console.log('📥 Downloading video from S3...')
        const videoBuffer = await getObject(video.keyOriginal)
        
        if (!videoBuffer) {
          console.error(`❌ Failed to download video: ${video.keyOriginal}`)
          errorCount++
          continue
        }

        // Generate thumbnail filename
        const thumbnailKey = video.keyOriginal.replace(/\.(mp4|mov|avi|mkv|webm)$/i, '_thumb.jpg')
        const tempThumbnailPath = path.join(os.tmpdir(), `thumbnail_${video.id}_${Date.now()}.jpg`)

        // Generate thumbnail
        console.log('🖼️  Generating thumbnail...')
        await generateVideoThumbnail(videoBuffer, tempThumbnailPath)

        // Read generated thumbnail
        const thumbnailBuffer = fs.readFileSync(tempThumbnailPath)

        // Upload thumbnail to S3
        console.log('📤 Uploading thumbnail to S3...')
        await putObject(thumbnailKey, thumbnailBuffer, 'image/jpeg')

        // Update database
        console.log('💾 Updating database...')
        await prisma.video.update({
          where: { id: video.id },
          data: { keyThumb: thumbnailKey }
        })

        // Clean up temp file
        try {
          fs.unlinkSync(tempThumbnailPath)
        } catch (e) {
          console.warn('⚠️  Failed to clean up temp thumbnail:', e.message)
        }

        console.log(`✅ Successfully processed video ${video.id}`)
        successCount++

      } catch (error) {
        console.error(`❌ Error processing video ${video.id}:`, error.message)
        errorCount++
      }
    }

    console.log(`\n📈 Thumbnail generation complete!`)
    console.log(`✅ Success: ${successCount}`)
    console.log(`❌ Errors: ${errorCount}`)
    console.log(`📊 Total: ${successCount + errorCount}`)

  } catch (error) {
    console.error('💥 Fatal error:', error)
  } finally {
    await prisma.$disconnect()
  }
}

// Run if called directly
if (require.main === module) {
  processVideoThumbnails()
    .then(() => {
      console.log('🏁 Script finished')
      process.exit(0)
    })
    .catch((error) => {
      console.error('💥 Script failed:', error)
      process.exit(1)
    })
}

module.exports = { processVideoThumbnails }