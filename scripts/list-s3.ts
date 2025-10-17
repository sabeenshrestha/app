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

async function listS3Contents() {
  console.log(`🔍 Listing contents of S3 bucket: ${S3_BUCKET}`)
  console.log(`📍 Region: ${S3_REGION}`)
  console.log(`🔗 Endpoint: ${S3_ENDPOINT || 'Default AWS'}`)
  
  try {
    const listCommand = new ListObjectsV2Command({
      Bucket: S3_BUCKET,
      MaxKeys: 50 // Limit to first 50 objects
    })
    
    const response = await s3.send(listCommand)
    const objects = response.Contents || []
    
    console.log(`\n📁 Found ${objects.length} objects (showing first 50):`)
    console.log('─'.repeat(80))
    
    objects.forEach((obj, index) => {
      const size = obj.Size ? `${(obj.Size / 1024).toFixed(1)}KB` : 'unknown'
      const modified = obj.LastModified?.toISOString().split('T')[0] || 'unknown'
      console.log(`${(index + 1).toString().padStart(2)}. ${obj.Key} (${size}, ${modified})`)
    })
    
    if (response.IsTruncated) {
      console.log('\n... (more files available)')
    }
    
    console.log('\n📊 File type breakdown:')
    const extensions = new Map<string, number>()
    objects.forEach(obj => {
      if (obj.Key) {
        const ext = obj.Key.split('.').pop()?.toLowerCase() || 'no-ext'
        extensions.set(ext, (extensions.get(ext) || 0) + 1)
      }
    })
    
    Array.from(extensions.entries())
      .sort((a, b) => b[1] - a[1])
      .forEach(([ext, count]) => {
        console.log(`  .${ext}: ${count} files`)
      })
    
  } catch (error) {
    console.error('❌ Error listing S3 contents:', error)
    
    if (error instanceof Error) {
      if (error.message.includes('AccessDenied')) {
        console.log('\n💡 This might be due to:')
        console.log('   - Incorrect AWS credentials')
        console.log('   - Insufficient S3 permissions')
        console.log('   - Wrong bucket name or region')
      } else if (error.message.includes('NoSuchBucket')) {
        console.log('\n💡 The bucket might not exist or the name is incorrect')
      }
    }
  }
}

listS3Contents().catch(console.error)