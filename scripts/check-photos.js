const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function checkAndCleanPhotos() {
  try {
    console.log('🔍 Checking Photo table...');
    
    // Get all photos
    const photos = await prisma.photo.findMany({
      include: {
        albums: {
          include: {
            album: true
          }
        },
        tags: {
          include: {
            tag: true
          }
        }
      }
    });
    
    console.log(`Found ${photos.length} photos in database:`);
    
    if (photos.length === 0) {
      console.log('✅ Photo table is empty - this is expected since you only have videos in S3');
      return;
    }
    
    // Check each photo
    const samplePhotos = [];
    const realPhotos = [];
    
    photos.forEach(photo => {
      if (photo.keyOriginal?.includes('photos/sample/')) {
        samplePhotos.push(photo);
      } else {
        realPhotos.push(photo);
      }
      
      console.log(`📸 ${photo.filename || 'Unknown'}`);
      console.log(`   Key: ${photo.keyOriginal}`);
      console.log(`   Albums: ${photo.albums?.map(a => a.album.title).join(', ') || 'None'}`);
      console.log(`   Created: ${photo.createdAt}`);
      console.log('');
    });
    
    console.log(`\n📊 Summary:`);
    console.log(`   Sample photos: ${samplePhotos.length}`);
    console.log(`   Real photos: ${realPhotos.length}`);
    
    if (samplePhotos.length > 0) {
      console.log('\n🧹 Sample photos detected. These are fake entries that point to non-existent S3 objects.');
      console.log('Would you like to remove them? (They cause 404 errors)');
      
      // For now, let's remove them automatically
      console.log('\n🗑️  Removing sample photos...');
      
      for (const photo of samplePhotos) {
        // Remove photo-tag relationships first
        await prisma.photoTag.deleteMany({
          where: { photoId: photo.id }
        });
        
        // Remove the photo
        await prisma.photo.delete({
          where: { id: photo.id }
        });
        
        console.log(`   ✅ Removed: ${photo.filename || photo.keyOriginal}`);
      }
      
      console.log(`\n🎉 Cleanup completed! Removed ${samplePhotos.length} sample photos.`);
    }
    
    // Show final count
    const finalCount = await prisma.photo.count();
    console.log(`\n📈 Final photo count: ${finalCount}`);
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkAndCleanPhotos();