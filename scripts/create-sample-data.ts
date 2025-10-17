#!/usr/bin/env tsx
import { config } from 'dotenv'
import { PrismaClient } from '@prisma/client'

// Load environment variables from .env file
config()

const prisma = new PrismaClient()

async function createSampleData() {
  console.log('🎨 Creating sample photo data...')
  
  try {
    // Create some sample tags
    const tags = await Promise.all([
      prisma.tag.upsert({ where: { name: 'family' }, create: { name: 'family' }, update: {} }),
      prisma.tag.upsert({ where: { name: 'vacation' }, create: { name: 'vacation' }, update: {} }),
      prisma.tag.upsert({ where: { name: 'nature' }, create: { name: 'nature' }, update: {} }),
      prisma.tag.upsert({ where: { name: 'city' }, create: { name: 'city' }, update: {} }),
      prisma.tag.upsert({ where: { name: 'sunset' }, create: { name: 'sunset' }, update: {} }),
    ])
    
    // Create some sample albums
    const albums = await Promise.all([
      prisma.album.upsert({ 
        where: { title: 'Summer 2023' }, 
        create: { title: 'Summer 2023', description: 'Our amazing summer vacation' }, 
        update: {} 
      }),
      prisma.album.upsert({ 
        where: { title: 'City Life' }, 
        create: { title: 'City Life', description: 'Urban photography collection' }, 
        update: {} 
      }),
      prisma.album.upsert({ 
        where: { title: 'Family Moments' }, 
        create: { title: 'Family Moments', description: 'Special family memories' }, 
        update: {} 
      }),
    ])
    
    console.log(`✅ Created ${tags.length} tags and ${albums.length} albums`)
    
    // Create sample photos with realistic placeholder URLs
    const samplePhotos = [
      {
        name: 'sunset-beach.jpg',
        width: 1920,
        height: 1080,
        albumId: albums[0].id, // Summer 2023
        tagIds: [tags[1].id, tags[4].id], // vacation, sunset
        lat: -33.8688,
        lng: 151.2093,
        takenAt: new Date('2023-07-15T18:30:00Z')
      },
      {
        name: 'family-picnic.jpg',
        width: 1600,
        height: 1200,
        albumId: albums[2].id, // Family Moments
        tagIds: [tags[0].id], // family
        lat: -33.8650,
        lng: 151.2094,
        takenAt: new Date('2023-08-20T12:15:00Z')
      },
      {
        name: 'city-skyline.jpg',
        width: 2048,
        height: 1024,
        albumId: albums[1].id, // City Life
        tagIds: [tags[3].id], // city
        lat: -33.8675,
        lng: 151.2070,
        takenAt: new Date('2023-09-10T20:00:00Z')
      },
      {
        name: 'mountain-hike.jpg',
        width: 1920,
        height: 1440,
        albumId: albums[0].id, // Summer 2023
        tagIds: [tags[2].id, tags[1].id], // nature, vacation
        lat: -33.7174,
        lng: 150.3039,
        takenAt: new Date('2023-07-22T14:30:00Z')
      },
      {
        name: 'coffee-shop.jpg',
        width: 1280,
        height: 960,
        albumId: albums[1].id, // City Life
        tagIds: [tags[3].id], // city
        lat: -33.8688,
        lng: 151.2073,
        takenAt: new Date('2023-10-05T09:45:00Z')
      }
    ]
    
    let createdCount = 0
    
    for (const photo of samplePhotos) {
      const baseKey = `photos/sample/${Date.now()}-${photo.name}`
      const keyOriginal = baseKey.replace('.jpg', '-orig.jpg')
      const keyThumb = baseKey.replace('.jpg', '.thumb.jpg')
      const keySm = baseKey.replace('.jpg', '.sm.jpg')
      const keyMd = baseKey.replace('.jpg', '.md.jpg')
      const keyLg = baseKey.replace('.jpg', '.lg.jpg')
      
      // Check if photo already exists
      const existing = await prisma.photo.findFirst({
        where: { keyOriginal }
      })
      
      if (existing) {
        console.log(`⏭️  Skipping existing: ${photo.name}`)
        continue
      }
      
      const createdPhoto = await prisma.photo.create({
        data: {
          keyOriginal,
          keyThumb,
          keySm,
          keyMd,
          keyLg,
          width: photo.width,
          height: photo.height,
          lat: photo.lat,
          lng: photo.lng,
          takenAt: photo.takenAt,
          tags: {
            create: photo.tagIds.map(tagId => ({ tagId }))
          },
          albums: {
            create: [{ albumId: photo.albumId }]
          }
        }
      })
      
      console.log(`✅ Created sample photo: ${photo.name} (ID: ${createdPhoto.id})`)
      createdCount++
    }
    
    console.log(`\n🎉 Sample data creation completed!`)
    console.log(`📸 Created ${createdCount} sample photos`)
    console.log(`🏷️  Created ${tags.length} tags`)
    console.log(`📁 Created ${albums.length} albums`)
    
    console.log(`\n💡 Note: These are placeholder photos with sample data.`)
    console.log(`   The image URLs point to non-existent files, but you can now:`)
    console.log(`   1. See the app structure and navigation`)
    console.log(`   2. Test filtering by tags and albums`)
    console.log(`   3. Upload real photos which will replace this sample data`)
    
  } catch (error) {
    console.error('❌ Error creating sample data:', error)
  } finally {
    await prisma.$disconnect()
  }
}

createSampleData().catch(console.error)