import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getObject, putObject } from '@/lib/s3'
import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'

const THUMBNAIL_APIS_ENABLED = process.env.ENABLE_THUMBNAIL_APIS === '1'

const THUMBNAIL_WIDTH = 320
const THUMBNAIL_HEIGHT = 240
const THUMBNAIL_SUFFIX = '_thumb.jpg'

// Use a loose type here to avoid ESM/CJS default interop typing issues
let ffmpegModulePromise: Promise<any> | null = null

async function getFfmpeg() {
  const mod: any = await (ffmpegModulePromise ??= import('fluent-ffmpeg'))
  // Support both ESM default and CJS export shapes
  return mod?.default ?? mod
}

export const dynamic = 'force-dynamic'

function thumbnailsDisabledResponse() {
  return NextResponse.json(
    {
      error: 'Video thumbnail APIs are disabled',
      hint: 'Set ENABLE_THUMBNAIL_APIS=1 in your environment to enable them.',
    },
    { status: 503 },
  )
}

function getExpectedThumbnailKey(videoKey: string) {
  return videoKey.replace(/\.(mp4|avi|mov|wmv|flv|webm|mkv|m4v|3gp|ogv)$/i, THUMBNAIL_SUFFIX)
}

async function generateVideoThumbnail(inputBuffer: Buffer, outputPath: string) {
  const ffmpeg = await getFfmpeg()
  const tempInputPath = path.join(os.tmpdir(), `temp_video_${Date.now()}.mp4`)

  await fs.writeFile(tempInputPath, inputBuffer)

  try {
    await new Promise<void>((resolve, reject) => {
      ffmpeg(tempInputPath)
        .screenshots({
          timestamps: ['00:00:02'],
          filename: path.basename(outputPath),
          folder: path.dirname(outputPath),
          size: `${THUMBNAIL_WIDTH}x${THUMBNAIL_HEIGHT}`,
        })
        .on('end', () => resolve())
        .on('error', (err: unknown) => reject(err))
    })
  } finally {
    await fs.rm(tempInputPath, { force: true }).catch(() => {})
  }
}

export async function POST() {
  if (!THUMBNAIL_APIS_ENABLED) {
    return thumbnailsDisabledResponse()
  }

  try {
    const videos = await prisma.video.findMany({
      where: { OR: [{ keyThumb: null }, { keyThumb: '' }] },
      select: { id: true, keyOriginal: true },
    })

    if (videos.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'All videos already have thumbnails.',
        processed: 0,
        errors: 0,
      })
    }

    let processed = 0
    let errors = 0
    const errorDetails: string[] = []

    for (const video of videos) {
      const thumbnailKey = getExpectedThumbnailKey(video.keyOriginal)
      const tempThumbnailPath = path.join(os.tmpdir(), `video_thumb_${video.id}_${Date.now()}.jpg`)

      try {
        const videoBuffer = await getObject(video.keyOriginal)
        if (!videoBuffer) {
          throw new Error(`Unable to download original video ${video.keyOriginal}`)
        }

        await generateVideoThumbnail(videoBuffer, tempThumbnailPath)
        const thumbnailBuffer = await fs.readFile(tempThumbnailPath)

        await putObject(thumbnailKey, thumbnailBuffer, 'image/jpeg')
        await prisma.video.update({
          where: { id: video.id },
          data: { keyThumb: thumbnailKey },
        })

        processed++
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error'
        console.error(`Error processing video ${video.keyOriginal}:`, error)
        errorDetails.push(`${video.keyOriginal}: ${message}`)
        errors++
      } finally {
        await fs.rm(tempThumbnailPath, { force: true }).catch(() => {})
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Video thumbnail generation completed',
      processed,
      errors,
      errorDetails: errorDetails.slice(0, 10),
      totalProcessed: videos.length,
    })
  } catch (error) {
    console.error('Fatal error generating video thumbnails:', error)
    return NextResponse.json(
      {
        error: 'Failed to generate video thumbnails',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    )
  }
}

export async function GET() {
  if (!THUMBNAIL_APIS_ENABLED) {
    return thumbnailsDisabledResponse()
  }

  try {
    const totalVideos = await prisma.video.count()
    const videosWithThumbnails = await prisma.video.count({
      where: { AND: [{ keyThumb: { not: null } }, { keyThumb: { not: '' } }] },
    })
    const videosWithoutThumbnails = totalVideos - videosWithThumbnails

    return NextResponse.json({
      totalVideos,
      videosWithThumbnails,
      videosWithoutThumbnails,
      thumbnailCoverage: totalVideos > 0 ? Math.round((videosWithThumbnails / totalVideos) * 100) : 0,
    })
  } catch (error) {
    console.error('Error getting video thumbnail stats:', error)
    return NextResponse.json(
      { error: 'Failed to get thumbnail statistics' },
      { status: 500 },
    )
  }
}
