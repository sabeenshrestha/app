import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getObject, putObject, headObject } from '@/lib/s3'
import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'

// Guard heavy thumbnail logic behind an explicit opt-in
const THUMBNAIL_APIS_ENABLED = process.env.ENABLE_THUMBNAIL_APIS === '1'

const THUMBNAIL_CONFIG = {
  portrait: { width: 240, height: 320, quality: 85 },
  landscape: { width: 320, height: 240, quality: 85 },
}

const THUMBNAIL_SUFFIX = '_thumb.jpg'

// Use a loose type here to avoid ESM/CJS default interop typing issues
let sharpModulePromise: Promise<any> | null = null

async function getSharp() {
  const mod: any = await (sharpModulePromise ??= import('sharp'))
  // Support both ESM default and CJS export shapes
  return mod?.default ?? mod
}

export const dynamic = 'force-dynamic'

function thumbnailsDisabledResponse() {
  return NextResponse.json(
    {
      error: 'Photo thumbnail APIs are disabled',
      hint: 'Set ENABLE_THUMBNAIL_APIS=1 in your environment to enable them.',
    },
    { status: 503 },
  )
}

function getExpectedThumbnailKey(photoKey: string): string {
  return photoKey.replace(/\.(jpg|jpeg|png|webp|tiff|bmp)$/i, THUMBNAIL_SUFFIX)
}

async function detectOrientation(imageBuffer: Buffer): Promise<boolean> {
  try {
    const sharp = await getSharp()
    const metadata = await sharp(imageBuffer).metadata()
    const { width = 0, height = 0, orientation } = metadata

    const rotated = orientation && orientation >= 5 && orientation <= 8
    const actualWidth = rotated ? height : width
    const actualHeight = rotated ? width : height

    return (actualHeight || 0) > (actualWidth || 0)
  } catch (error) {
    console.error('Error detecting photo orientation:', error)
    return false
  }
}

async function generatePhotoThumbnail(inputBuffer: Buffer, outputPath: string, isPortrait: boolean) {
  const sharp = await getSharp()
  const config = isPortrait ? THUMBNAIL_CONFIG.portrait : THUMBNAIL_CONFIG.landscape

  await sharp(inputBuffer)
    .resize(config.width, config.height, {
      fit: 'cover',
      position: 'center',
    })
    .jpeg({
      quality: config.quality,
      progressive: true,
    })
    .toFile(outputPath)
}

export async function GET() {
  if (!THUMBNAIL_APIS_ENABLED) {
    return thumbnailsDisabledResponse()
  }

  try {
    const totalPhotos = await prisma.photo.count()
    const photosWithGeneratedThumbnails = await prisma.photo.count({
      where: { keyThumb: { endsWith: THUMBNAIL_SUFFIX } },
    })

    const photosWithoutThumbnails = totalPhotos - photosWithGeneratedThumbnails
    const coverage = totalPhotos > 0 ? Math.round((photosWithGeneratedThumbnails / totalPhotos) * 100) : 0

    return NextResponse.json({
      totalPhotos,
      photosWithThumbnails: photosWithGeneratedThumbnails,
      photosWithoutThumbnails,
      coverage,
    })
  } catch (error) {
    console.error('Error getting photo thumbnail stats:', error)
    return NextResponse.json(
      { error: 'Failed to get photo thumbnail statistics' },
      { status: 500 },
    )
  }
}

export async function POST() {
  if (!THUMBNAIL_APIS_ENABLED) {
    return thumbnailsDisabledResponse()
  }

  try {
    const photos = await prisma.photo.findMany({
      where: { NOT: { keyThumb: { endsWith: THUMBNAIL_SUFFIX } } },
      select: { id: true, keyOriginal: true },
    })

    if (photos.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'All photos already have thumbnails.',
        processed: 0,
        skipped: 0,
        errors: 0,
      })
    }

    let processed = 0
    let skipped = 0
    let errors = 0

    for (const photo of photos) {
      const expectedThumbnailKey = getExpectedThumbnailKey(photo.keyOriginal)
      const tempThumbnailPath = path.join(os.tmpdir(), `photo_thumb_${photo.id}_${Date.now()}.jpg`)

      try {
        if (await headObject(expectedThumbnailKey)) {
          await prisma.photo.update({
            where: { id: photo.id },
            data: { keyThumb: expectedThumbnailKey },
          })
          skipped++
          continue
        }

        const photoBuffer = await getObject(photo.keyOriginal)
        if (!photoBuffer) {
          throw new Error(`Unable to download original photo ${photo.keyOriginal}`)
        }

        const isPortrait = await detectOrientation(photoBuffer)

        await generatePhotoThumbnail(photoBuffer, tempThumbnailPath, isPortrait)
        const thumbnailBuffer = await fs.readFile(tempThumbnailPath)

        await putObject(expectedThumbnailKey, thumbnailBuffer, 'image/jpeg')

        await prisma.photo.update({
          where: { id: photo.id },
          data: { keyThumb: expectedThumbnailKey },
        })

        processed++
      } catch (error) {
        console.error(`Error processing ${photo.keyOriginal}:`, error)
        errors++
      } finally {
        await fs.rm(tempThumbnailPath, { force: true }).catch(() => {})
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Photo thumbnail generation completed',
      processed,
      skipped,
      errors,
      totalProcessed: photos.length,
    })
  } catch (error) {
    console.error('Error in photo thumbnail generation:', error)
    return NextResponse.json(
      { error: 'Failed to generate photo thumbnails', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 },
    )
  }
}
