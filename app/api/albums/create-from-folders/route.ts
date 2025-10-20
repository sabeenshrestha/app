import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    console.log('Starting retroactive album creation for existing files...')
    
    let processedPhotos = 0
    let processedVideos = 0
    let createdAlbums = 0
    let associatedFiles = 0

    // Process existing photos without album associations
    const photosWithoutAlbums = await prisma.photo.findMany({
      where: {
        albums: {
          none: {} // Photos that have no album associations
        }
      }
    })

    console.log(`Found ${photosWithoutAlbums.length} photos without album associations`)

    for (const photo of photosWithoutAlbums) {
      const keyParts = photo.keyOriginal.split('/')
      if (keyParts.length > 1) {
        const folderName = keyParts[0]
        
        // Find or create album
        let album = await prisma.album.findFirst({
          where: { title: folderName }
        })
        
        if (!album) {
          album = await prisma.album.create({
            data: { title: folderName }
          })
          createdAlbums++
          console.log(`Created album: ${folderName}`)
        }
        
        // Create association
        try {
          await prisma.albumPhoto.create({
            data: {
              albumId: album.id,
              photoId: photo.id
            }
          })
          associatedFiles++
          console.log(`Associated photo ${photo.keyOriginal} with album ${folderName}`)
        } catch (error) {
          // Association might already exist
          console.log(`Photo ${photo.keyOriginal} already associated with album ${folderName}`)
        }
      }
      processedPhotos++
    }

    // Process existing videos without album associations
    const videosWithoutAlbums = await prisma.video.findMany({
      where: {
        albums: {
          none: {} // Videos that have no album associations
        }
      }
    })

    console.log(`Found ${videosWithoutAlbums.length} videos without album associations`)

    for (const video of videosWithoutAlbums) {
      const keyParts = video.keyOriginal.split('/')
      if (keyParts.length > 1) {
        const folderName = keyParts[0]
        
        // Find or create album
        let album = await prisma.album.findFirst({
          where: { title: folderName }
        })
        
        if (!album) {
          album = await prisma.album.create({
            data: { title: folderName }
          })
          createdAlbums++
          console.log(`Created album: ${folderName}`)
        }
        
        // Create association
        try {
          await prisma.albumVideo.create({
            data: {
              albumId: album.id,
              videoId: video.id
            }
          })
          associatedFiles++
          console.log(`Associated video ${video.keyOriginal} with album ${folderName}`)
        } catch (error) {
          // Association might already exist
          console.log(`Video ${video.keyOriginal} already associated with album ${folderName}`)
        }
      }
      processedVideos++
    }

    console.log('Retroactive album creation completed')

    return NextResponse.json({
      success: true,
      message: `Successfully processed existing files and created album associations`,
      results: {
        processedPhotos,
        processedVideos,
        createdAlbums,
        associatedFiles
      }
    })
  } catch (error) {
    console.error('Retroactive album creation error:', error)
    return NextResponse.json(
      { 
        error: 'Failed to create retroactive albums',
        details: error instanceof Error ? error.message : 'Unknown error'
      }, 
      { status: 500 }
    )
  }
}