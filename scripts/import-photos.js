const { PrismaClient } = require('@prisma/client');
const { S3Client, ListObjectsV2Command } = require('@aws-sdk/client-s3');

const prisma = new PrismaClient();
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'ap-southeast-2',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const BUCKET_NAME = 'home-videos-sabeenshrestha';

async function importPhotos() {
  try {
    console.log('Starting photo import from S3...');
    
    // List all objects in the photos directory
    const listCommand = new ListObjectsV2Command({
      Bucket: BUCKET_NAME,
      Prefix: 'photos/',
    });
    
    const response = await s3Client.send(listCommand);
    const photoObjects = response.Contents?.filter(obj => 
      obj.Key &&
      !obj.Key.endsWith('/') && // Skip directories
      (obj.Key.toLowerCase().endsWith('.jpg') ||
       obj.Key.toLowerCase().endsWith('.jpeg') ||
       obj.Key.toLowerCase().endsWith('.png') ||
       obj.Key.toLowerCase().endsWith('.gif') ||
       obj.Key.toLowerCase().endsWith('.webp'))
    ) || [];
    
    console.log(`Found ${photoObjects.length} photos in S3`);
    
    // Get or create albums based on folder structure
    const albumMap = new Map();
    
    for (const obj of photoObjects) {
      const pathParts = obj.Key.split('/');
      if (pathParts.length > 2) {
        const albumName = pathParts[1]; // e.g., "family", "vacation", etc.
        
        if (!albumMap.has(albumName)) {
          let album = await prisma.album.findFirst({
            where: { title: albumName }
          });
          
          if (!album) {
            album = await prisma.album.create({
              data: {
                title: albumName,
                description: `Photos from ${albumName}`
              }
            });
            console.log(`Created album: ${albumName}`);
          }
          
          albumMap.set(albumName, album);
        }
      }
    }
    
    // Import photos
    let importedCount = 0;
    let skippedCount = 0;
    
    for (const obj of photoObjects) {
      try {
        // Check if photo already exists
        const existingPhoto = await prisma.photo.findFirst({
          where: { keyOriginal: obj.Key }
        });
        
        if (existingPhoto) {
          skippedCount++;
          continue;
        }
        
        // Determine album
        const pathParts = obj.Key.split('/');
        const albumName = pathParts.length > 2 ? pathParts[1] : 'general';
        const album = albumMap.get(albumName);
        
        // Extract filename
        const filename = pathParts[pathParts.length - 1];
        
        // Create photo record
        const photo = await prisma.photo.create({
          data: {
            filename: filename,
            keyOriginal: obj.Key,
            keySm: obj.Key, // Using original for now, can be updated later
            keyThumb: obj.Key, // Using original for now, can be updated later
            fileSize: obj.Size || 0,
            albumId: album?.id || null,
            createdAt: obj.LastModified || new Date(),
          }
        });
        
        importedCount++;
        
        if (importedCount % 10 === 0) {
          console.log(`Imported ${importedCount} photos...`);
        }
        
      } catch (error) {
        console.error(`Error importing photo ${obj.Key}:`, error.message);
      }
    }
    
    console.log('\n📸 Photo Import Summary:');
    console.log(`✅ Successfully imported: ${importedCount} photos`);
    console.log(`⏭️  Skipped (already exist): ${skippedCount} photos`);
    console.log(`📁 Created/Found albums: ${albumMap.size}`);
    
    // Show album statistics
    const albumStats = await prisma.album.findMany({
      include: {
        _count: {
          select: {
            photos: true,
            videos: true
          }
        }
      }
    });
    
    console.log('\n📊 Album Statistics:');
    albumStats.forEach(album => {
      console.log(`  ${album.title}: ${album._count.photos} photos, ${album._count.videos} videos`);
    });
    
  } catch (error) {
    console.error('Error during photo import:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the import
importPhotos();