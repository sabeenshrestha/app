#!/usr/bin/env tsx
import { config } from 'dotenv'
import { S3Client, ListObjectsV2Command } from '@aws-sdk/client-s3'

// Load environment variables from .env file
config()

const S3_REGION = process.env.S3_REGION || 'ap-southeast-2'
const S3_BUCKET = process.env.S3_BUCKET as string
const S3_ENDPOINT = process.env.S3_ENDPOINT

const s3 = new S3Client({
  region: S3_REGION,
  endpoint: S3_ENDPOINT || undefined,
  forcePathStyle: !!S3_ENDPOINT,
})

async function searchForImages() {
  console.log(`🔍 Searching for image files in S3 bucket: ${S3_BUCKET}`)
  
  try {
    // Search common prefixes for images
    const prefixes = ['', 'photos/', 'images/', 'pictures/']
    
    for (const prefix of prefixes) {
      console.log(`\n📁 Checking prefix: "${prefix}"`)
      
      const listCommand = new ListObjectsV2Command({
        Bucket: S3_BUCKET,
        Prefix: prefix,
        MaxKeys: 100
      })
      
      const response = await s3.send(listCommand)
      const objects = response.Contents || []
      
      // Filter for image files
      const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp']
      const imageFiles = objects.filter(obj => {
        if (!obj.Key) return false
        const ext = obj.Key.toLowerCase().split('.').pop()
        return ext && imageExtensions.includes('.' + ext)
      })
      
      if (imageFiles.length > 0) {
        console.log(`✅ Found ${imageFiles.length} image files:`)
        imageFiles.slice(0, 10).forEach((obj, index) => {
          const size = obj.Size ? `${(obj.Size / 1024).toFixed(1)}KB` : 'unknown'
          console.log(`   ${index + 1}. ${obj.Key} (${size})`)
        })
        if (imageFiles.length > 10) {
          console.log(`   ... and ${imageFiles.length - 10} more`)
        }
      } else {
        console.log(`❌ No image files found`)
      }
    }
    
    // Also check what file types are actually in the bucket
    console.log(`\n📊 All file extensions in bucket:`)
    const allListCommand = new ListObjectsV2Command({
      Bucket: S3_BUCKET,
      MaxKeys: 1000
    })
    
    const allResponse = await s3.send(allListCommand)
    const allObjects = allResponse.Contents || []
    
    const extensions = new Map<string, number>()
    allObjects.forEach(obj => {
      if (obj.Key && obj.Key.includes('.')) {
        const ext = '.' + obj.Key.toLowerCase().split('.').pop()
        extensions.set(ext, (extensions.get(ext) || 0) + 1)
      }
    })
    
    Array.from(extensions.entries())
      .sort((a, b) => b[1] - a[1])
      .forEach(([ext, count]) => {
        console.log(`  ${ext}: ${count} files`)
      })
    
  } catch (error) {
    console.error('❌ Error searching for images:', error)
  }
}

searchForImages().catch(console.error)