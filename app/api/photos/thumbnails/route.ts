import { NextRequest, NextResponse } from 'next/server'
import { S3Client, GetObjectCommand, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3'
import { PrismaClient } from '@prisma/client'
import sharp from 'sharp'
import fs from 'fs'
import path from 'path'
import os from 'os'

const prisma = new PrismaClient()

const S3_REGION = process.env.S3_REGION || process.env.AWS_REGION || 'ap-southeast-2'
const S3_BUCKET = process.env.S3_BUCKET || process.env.S3_BUCKET_NAME as string
const S3_ENDPOINT = process.env.S3_ENDPOINT

const s3 = new S3Client({
  region: S3_REGION,
  endpoint: S3_ENDPOINT || undefined,
  forcePathStyle: !!S3_ENDPOINT,
})

// Thumbnail configuration
const THUMBNAIL_CONFIG = {
  portrait: {
    width: 240,
    height: 320,
    quality: 85
  },
  landscape: {
    width: 320,
    height: 240,
    quality: 85
  }
}

async function generatePhotoThumbnail(inputBuffer: Buffer, outputPath: string, isPortrait: boolean = false): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      const config = isPortrait ? THUMBNAIL_CONFIG.portrait : THUMBNAIL_CONFIG.landscape
      
      sharp(inputBuffer)
        .resize(config.width, config.height, {
          fit: 'cover',
          position: 'center'
        })
        .jpeg({
          quality: config.quality,
          progressive: true
        })
        .toFile(outputPath, (err, info) => {
          if (err) {
            reject(err)
          } else {
            resolve(outputPath)
          }
        })
    } catch (error) {
      reject(error)
    }
  })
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
    return false
  }
}

function getExpectedThumbnailKey(photoKey: string): string {
  return photoKey.replace(/\.(jpg|jpeg|png|webp|tiff|bmp)$/i, '_thumb.jpg')
}

async function detectOrientation(imageBuffer: Buffer): Promise<boolean> {
  try {
    const metadata = await sharp(imageBuffer).metadata()
    const { width, height, orientation } = metadata
    
    let actualWidth = width || 0
    let actualHeight = height || 0
    
    if (orientation && orientation >= 5 && orientation <= 8) {
      actualWidth = height || 0
      actualHeight = width || 0
    }
    
    return actualHeight > actualWidth
  } catch (error) {
    console.error('Error detecting orientation:', error)
    return false
  }
}

export async function GET(req: NextRequest) {
  try {
    // For photos, we'll check if keyThumb contains actual thumbnail files vs the generated URLs
    // Photos that need thumbnails are those with keyThumb that doesn't end with '_thumb.jpg'
    const totalPhotos = await prisma.photo.count()
    
    const photosWithGeneratedThumbnails = await prisma.photo.count({
      where: {
        keyThumb: { endsWith: '_thumb.jpg' }
      }
    })
    
    const photosWithoutThumbnails = totalPhotos - photosWithGeneratedThumbnails
    const coverage = totalPhotos > 0 ? Math.round((photosWithGeneratedThumbnails / totalPhotos) * 100) : 0

    return NextResponse.json({
      totalPhotos,
      photosWithThumbnails: photosWithGeneratedThumbnails,
      photosWithoutThumbnails,
      coverage
    })
  } catch (error) {
    console.error('Error getting photo thumbnail stats:', error)
    return NextResponse.json(
      { error: 'Failed to get photo thumbnail statistics' },
      { status: 500 }
    )
  }
}

export async function POST(req: NextRequest) {
  try {
    console.log('🖼️  Starting photo thumbnail generation via API...')
    
    // Get all photos that don't have generated thumbnails
    const photos = await prisma.photo.findMany({
      where: {
        NOT: {
          keyThumb: { endsWith: '_thumb.jpg' }
        }
      },
      select: {
        id: true,
        keyOriginal: true,
        keyThumb: true
      }
    })
    
    if (photos.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'All photos already have thumbnails!',
        processed: 0,
        skipped: 0,
        errors: 0
      })
    }
    
    let processed = 0
    let skipped = 0
    let errors = 0
    
    for (const photo of photos) {
      try {
        const expectedThumbnailKey = getExpectedThumbnailKey(photo.keyOriginal)
        
        // Check if thumbnail already exists in S3
        const thumbnailExists = await checkThumbnailExists(expectedThumbnailKey)
        if (thumbnailExists) {
          // Update database to link existing thumbnail
          await prisma.photo.update({
            where: { id: photo.id },
            data: { keyThumb: expectedThumbnailKey }
          })
          skipped++
          continue
        }
        
        // Download original photo from S3
        const getCommand = new GetObjectCommand({
          Bucket: S3_BUCKET,
          Key: photo.keyOriginal
        })
        
        const response = await s3.send(getCommand)
        if (!response.Body) {
          throw new Error('No response body')
        }
        
        const chunks = []
        for await (const chunk of response.Body as any) {
          chunks.push(chunk)
        }
        const photoBuffer = Buffer.concat(chunks)
        
        // Detect orientation
        const isPortrait = await detectOrientation(photoBuffer)
        
        // Generate thumbnail
        const tempThumbnailPath = path.join(os.tmpdir(), `photo_thumb_${Date.now()}.jpg`)
        await generatePhotoThumbnail(photoBuffer, tempThumbnailPath, isPortrait)
        
        // Upload thumbnail to S3
        const thumbnailBuffer = fs.readFileSync(tempThumbnailPath)
        
        const putCommand = new PutObjectCommand({
          Bucket: S3_BUCKET,
          Key: expectedThumbnailKey,
          Body: thumbnailBuffer,
          ContentType: 'image/jpeg',
          Metadata: {
            'original-key': photo.keyOriginal,
            'thumbnail-type': 'photo',
            'orientation': isPortrait ? 'portrait' : 'landscape',
            'generated-at': new Date().toISOString()
          }
        })
        
        await s3.send(putCommand)
        
        // Update database
        await prisma.photo.update({
          where: { id: photo.id },
          data: { keyThumb: expectedThumbnailKey }
        })
        
        // Clean up temp file
        fs.unlinkSync(tempThumbnailPath)
        
        processed++
        
      } catch (error) {
        console.error(`Error processing ${photo.keyOriginal}:`, error)
        errors++
      }
    }
    
    return NextResponse.json({
      success: true,
      message: 'Photo thumbnail generation completed',
      processed,
      skipped,
      errors,
      totalProcessed: photos.length
    })
    
  } catch (error) {
    console.error('Error in photo thumbnail generation:', error)
    return NextResponse.json(
      { error: 'Failed to generate photo thumbnails', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}