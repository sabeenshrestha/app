#!/usr/bin/env node
const { config } = require('dotenv')
const { S3Client, GetObjectCommand, PutObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3')
const { PrismaClient } = require('@prisma/client')
const sharp = require('sharp')
const fs = require('fs')
const path = require('path')
const os = require('os')

// Load environment variables
config()

const prisma = new PrismaClient()

const S3_REGION = process.env.S3_REGION || process.env.AWS_REGION || 'ap-southeast-2'
const S3_BUCKET = process.env.S3_BUCKET || process.env.S3_BUCKET_NAME
const S3_ENDPOINT = process.env.S3_ENDPOINT

if (!S3_BUCKET) {
  console.error('❌ S3_BUCKET or S3_BUCKET_NAME environment variable is required')
  process.exit(1)
}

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

/**
 * Generate photo thumbnail using Sharp
 * @param {Buffer} inputBuffer - Input image buffer
 * @param {string} outputPath - Output thumbnail path
 * @param {boolean} isPortrait - Whether the image is portrait orientation
 */
async function generatePhotoThumbnail(inputBuffer, outputPath, isPortrait = false) {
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
            console.error('Sharp processing error:', err)
            reject(err)
          } else {
            console.log(`✅ Generated ${isPortrait ? 'portrait' : 'landscape'} thumbnail: ${config.width}x${config.height}`)
            resolve(outputPath)
          }
        })
    } catch (error) {
      console.error('Sharp setup error:', error)
      reject(error)
    }
  })
}

/**
 * Check if a thumbnail already exists in S3
 * @param {string} thumbnailKey - S3 key for the thumbnail
 * @returns {boolean}
 */
async function checkThumbnailExists(thumbnailKey) {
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

/**
 * Get expected thumbnail key for a photo
 * @param {string} photoKey - Original photo S3 key
 * @returns {string}
 */
function getExpectedThumbnailKey(photoKey) {
  // Convert photo.jpg -> photo_thumb.jpg
  return photoKey.replace(/\.(jpg|jpeg|png|webp|tiff|bmp)$/i, '_thumb.jpg')
}

/**
 * Detect if image is portrait based on metadata
 * @param {Buffer} imageBuffer - Image buffer
 * @returns {boolean}
 */
async function detectOrientation(imageBuffer) {
  try {
    const metadata = await sharp(imageBuffer).metadata()
    const { width, height, orientation } = metadata
    
    // Handle EXIF orientation
    let actualWidth = width
    let actualHeight = height
    
    if (orientation && orientation >= 5 && orientation <= 8) {
      // Orientations 5-8 involve 90/270 degree rotations
      actualWidth = height
      actualHeight = width
    }
    
    const isPortrait = actualHeight > actualWidth
    console.log(`📐 Image dimensions: ${actualWidth}x${actualHeight} (${isPortrait ? 'portrait' : 'landscape'})`)
    
    return isPortrait
  } catch (error) {
    console.error('Error detecting orientation:', error)
    return false // Default to landscape if detection fails
  }
}

/**
 * Process photos and generate thumbnails
 */
async function processPhotoThumbnails() {
  console.log('🖼️  Starting photo thumbnail generation...')
  
  try {
    // Get all photos that don't have new-style thumbnails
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
    
    console.log(`📸 Found ${photos.length} photos without thumbnails`)
    
    if (photos.length === 0) {
      console.log('🎉 All photos already have thumbnails!')
      return
    }
    
    let processed = 0
    let skipped = 0
    let errors = 0
    
    for (const photo of photos) {
      try {
        console.log(`\n📷 Processing photo ${processed + 1}/${photos.length}: ${photo.keyOriginal}`)
        
        const expectedThumbnailKey = getExpectedThumbnailKey(photo.keyOriginal)
        
        // Check if thumbnail already exists in S3
        const thumbnailExists = await checkThumbnailExists(expectedThumbnailKey)
        if (thumbnailExists) {
          console.log(`⏭️  Thumbnail already exists in S3: ${expectedThumbnailKey}`)
          
          // Update database to link existing thumbnail
          await prisma.photo.update({
            where: { id: photo.id },
            data: { keyThumb: expectedThumbnailKey }
          })
          
          skipped++
          continue
        }
        
        // Download original photo from S3
        console.log('⬇️  Downloading original photo...')
        const getCommand = new GetObjectCommand({
          Bucket: S3_BUCKET,
          Key: photo.keyOriginal
        })
        
        const response = await s3.send(getCommand)
        const photoBuffer = Buffer.concat(await response.Body.toArray())
        console.log(`📥 Downloaded ${Math.round(photoBuffer.length / 1024)}KB`)
        
        // Detect orientation
        const isPortrait = await detectOrientation(photoBuffer)
        
        // Generate thumbnail
        const tempThumbnailPath = path.join(os.tmpdir(), `photo_thumb_${Date.now()}.jpg`)
        console.log('🎨 Generating thumbnail...')
        
        await generatePhotoThumbnail(photoBuffer, tempThumbnailPath, isPortrait)
        
        // Upload thumbnail to S3
        console.log('⬆️  Uploading thumbnail to S3...')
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
        console.log(`📤 Uploaded thumbnail: ${expectedThumbnailKey} (${Math.round(thumbnailBuffer.length / 1024)}KB)`)
        
        // Update database
        await prisma.photo.update({
          where: { id: photo.id },
          data: { keyThumb: expectedThumbnailKey }
        })
        
        // Clean up temp file
        fs.unlinkSync(tempThumbnailPath)
        
        processed++
        console.log(`✅ Successfully processed: ${photo.keyOriginal}`)
        
      } catch (error) {
        console.error(`❌ Error processing ${photo.keyOriginal}:`, error)
        errors++
      }
    }
    
    console.log('\n🎉 Photo thumbnail generation completed!')
    console.log(`📊 Summary:`)
    console.log(`   ✅ Processed: ${processed}`)
    console.log(`   ⏭️  Skipped (already exist): ${skipped}`)
    console.log(`   ❌ Errors: ${errors}`)
    console.log(`   📸 Total photos: ${photos.length}`)
    
    // Show final statistics
    const totalPhotos = await prisma.photo.count()
    const photosWithNewThumbnails = await prisma.photo.count({
      where: {
        keyThumb: { endsWith: '_thumb.jpg' }
      }
    })
    
    const coverage = Math.round((photosWithNewThumbnails / totalPhotos) * 100)
    console.log(`\n📈 Overall Statistics:`)
    console.log(`   📸 Total photos: ${totalPhotos}`)
    console.log(`   🖼️  Photos with new-style thumbnails: ${photosWithNewThumbnails}`)
    console.log(`   📊 New thumbnail coverage: ${coverage}%`)
    
  } catch (error) {
    console.error('❌ Fatal error during photo thumbnail generation:', error)
  } finally {
    await prisma.$disconnect()
  }
}

// Run the script
if (require.main === module) {
  processPhotoThumbnails().catch(console.error)
}

module.exports = { processPhotoThumbnails, generatePhotoThumbnail }