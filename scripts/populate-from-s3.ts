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

function isImageFile(key: string): boolean {
  const ext = path.extname(key).toLowerCase()
  return ['.jpg', '.jpeg', '.png', '.webp'].includes(ext)
}

function isOriginalFile(key: string): boolean {
  return key.includes('-orig.') || (!key.includes('.thumb.') && !key.includes('.sm.') && !key.includes('.md.') && !key.includes('.lg.'))
}

function generateVariantKeys(originalKey: string): {
  keyOriginal: string
  keyThumb: string
  keySm: string
  keyMd: string
  keyLg: string
} {
  const baseName = originalKey.replace(/(-orig)?\.jpg$/i, '')
  
  return {
    keyOriginal: originalKey,
    keyThumb: `${baseName}.thumb.jpg`,
    keySm: `${baseName}.sm.jpg`,
    keyMd: `${baseName}.md.jpg`,
    keyLg: `${baseName}.lg.jpg`
  }
}

function getExpectedThumbnailKey(photoKey: string): string {
  // Generate expected new-style thumbnail key: photo.jpg -> photo_thumb.jpg
  return photoKey.replace(/\.(jpg|jpeg|png|webp|tiff|bmp)$/i, '_thumb.jpg')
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

function extractMetadataFromKey(key: string): {
  albumTitle?: string
  takenAt?: Date
} {
  // Extract album from path structure like "photos/albumname/file.jpg"
  const pathParts = key.split('/')
  let albumTitle: string | undefined
  
  if (pathParts.length >= 2 && pathParts[0] === 'photos') {
    albumTitle = pathParts[1] === 'ungrouped' ? undefined : pathParts[1]
  }
  
  // Try to extract timestamp from filename
  const filename = path.basename(key)
  const timestampMatch = filename.match(/^(\d{13})/)
  let takenAt: Date | undefined
  
  if (timestampMatch) {
    const timestamp = parseInt(timestampMatch[1])
    takenAt = new Date(timestamp)
  }
  
  return { albumTitle, takenAt }
}

async function populateFromS3() {
  console.log('🔍 Scanning S3 bucket for images...')
  
  try {
    const listCommand = new ListObjectsV2Command({
      Bucket: S3_BUCKET,
      Prefix: 'photos/', // Assuming photos are in a photos/ folder
    })
    
    const response = await s3.send(listCommand)
    const objects = response.Contents || []
    
    console.log(`📁 Found ${objects.length} objects in S3`)
    
    // Filter for original image files only
    const originalImages = objects
      .filter(obj => obj.Key && isImageFile(obj.Key) && isOriginalFile(obj.Key))
      .map(obj => obj.Key!)
    
    console.log(`🖼️  Found ${originalImages.length} original images`)
    
    let added = 0
    let skipped = 0
    
    for (const originalKey of originalImages) {
      try {
        // Check if photo already exists
        const existing = await prisma.photo.findFirst({
          where: { keyOriginal: originalKey }
        })
        
        if (existing) {
          console.log(`⏭️  Skipping existing: ${originalKey}`)
          skipped++
          continue
        }
        
        const { albumTitle, takenAt } = extractMetadataFromKey(originalKey)
        const variantKeys = generateVariantKeys(originalKey)
        
        // Check if new-style thumbnail exists in S3
        const expectedThumbnailKey = getExpectedThumbnailKey(originalKey)
        const newStyleThumbnailExists = await checkThumbnailExists(expectedThumbnailKey)
        
        // Use new-style thumbnail if it exists, otherwise use the old-style variant
        const thumbnailKey = newStyleThumbnailExists ? expectedThumbnailKey : variantKeys.keyThumb
        
        if (newStyleThumbnailExists) {
          console.log(`🖼️  Found new-style thumbnail: ${expectedThumbnailKey}`)
        }
        
        // Create or find album if albumTitle exists
        let album: { id: number } | undefined
        if (albumTitle) {
          album = await prisma.album.upsert({
            where: { title: albumTitle },
            create: { title: albumTitle },
            update: {}
          })
        }
        
        // Create photo record with estimated dimensions (you might want to fetch actual dimensions)
        const photo = await prisma.photo.create({
          data: {
            keyOriginal: variantKeys.keyOriginal,
            keyThumb: thumbnailKey, // Use new-style if available
            keySm: variantKeys.keySm,
            keyMd: variantKeys.keyMd,
            keyLg: variantKeys.keyLg,
            width: 1920, // Default width - you might want to fetch actual dimensions
            height: 1080, // Default height
            takenAt: takenAt,
            albums: album ? {
              create: [{ albumId: album.id }]
            } : undefined
          }
        })
        
        console.log(`✅ Added: ${originalKey} (ID: ${photo.id})`)
        added++
        
      } catch (error) {
        console.error(`❌ Error processing ${originalKey}:`, error)
      }
    }
    
    console.log(`\n🎉 Completed! Added ${added} photos, skipped ${skipped} existing photos`)
    
  } catch (error) {
    console.error('❌ Error scanning S3:', error)
  } finally {
    await prisma.$disconnect()
  }
}

// Run the script
populateFromS3().catch(console.error)