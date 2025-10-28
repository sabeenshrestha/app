import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'
import { getObject, putObject } from '@/lib/s3'
import ffmpeg from 'fluent-ffmpeg'
import fs from 'fs'
import path from 'path'
import os from 'os'

const prisma = new PrismaClient()

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

// Configuration
const THUMBNAIL_WIDTH = 320
const THUMBNAIL_HEIGHT = 240

async function generateVideoThumbnail(inputBuffer: Buffer, outputPath: string): Promise<string> {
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
            console.warn('Failed to clean up temp file:', e)
          }
          resolve(outputPath)
        })
        .on('error', (err: any) => {
          // Clean up temp input file
          try {
            fs.unlinkSync(tempInputPath)
          } catch (e) {
            console.warn('Failed to clean up temp file:', e)
          }
          reject(err)
        })
    } catch (error) {
      reject(error)
    }
  })
}

export async function POST(req: NextRequest) {
  try {
    console.log('🎬 Starting video thumbnail generation API...')
    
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
      return NextResponse.json({ 
        success: true, 
        message: 'All videos already have thumbnails!',
        processed: 0,
        errors: 0
      })
    }

    let successCount = 0
    let errorCount = 0
    const errors: string[] = []

    for (let i = 0; i < videos.length; i++) {
      const video = videos[i]
      console.log(`🔄 Processing video ${i + 1}/${videos.length}: ${video.keyOriginal}`)

      try {
        // Download video from S3
        console.log('📥 Downloading video from S3...')
        const videoBuffer = await getObject(video.keyOriginal)
        
        if (!videoBuffer) {
          const error = `Failed to download video: ${video.keyOriginal}`
          console.error(`❌ ${error}`)
          errors.push(error)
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
          console.warn('⚠️  Failed to clean up temp thumbnail:', e)
        }

        console.log(`✅ Successfully processed video ${video.id}`)
        successCount++

      } catch (error) {
        const errorMsg = `Error processing video ${video.id}: ${error instanceof Error ? error.message : 'Unknown error'}`
        console.error(`❌ ${errorMsg}`)
        errors.push(errorMsg)
        errorCount++
      }
    }

    console.log(`📈 Thumbnail generation complete!`)
    console.log(`✅ Success: ${successCount}`)
    console.log(`❌ Errors: ${errorCount}`)

    return NextResponse.json({
      success: true,
      message: `Processed ${successCount + errorCount} videos`,
      processed: successCount,
      errors: errorCount,
      errorDetails: errors.slice(0, 10) // Limit error details to first 10
    })

  } catch (error) {
    console.error('💥 Fatal error:', error)
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to generate video thumbnails', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      }, 
      { status: 500 }
    )
  }
}

export async function GET(req: NextRequest) {
  try {
    // Get statistics about video thumbnails
    const totalVideos = await prisma.video.count()
    const videosWithThumbnails = await prisma.video.count({
      where: {
        AND: [
          { keyThumb: { not: null } },
          { keyThumb: { not: '' } }
        ]
      }
    })
    const videosWithoutThumbnails = totalVideos - videosWithThumbnails

    return NextResponse.json({
      totalVideos,
      videosWithThumbnails,
      videosWithoutThumbnails,
      thumbnailCoverage: totalVideos > 0 ? Math.round((videosWithThumbnails / totalVideos) * 100) : 0
    })
  } catch (error) {
    console.error('Error getting thumbnail stats:', error)
    return NextResponse.json(
      { error: 'Failed to get thumbnail statistics' },
      { status: 500 }
    )
  }
}