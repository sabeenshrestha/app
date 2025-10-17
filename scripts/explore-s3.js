const { S3Client, ListObjectsV2Command } = require('@aws-sdk/client-s3');
require('dotenv').config();

const s3Client = new S3Client({
  region: process.env.S3_REGION || 'ap-southeast-2',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const BUCKET_NAME = process.env.S3_BUCKET || 'home-videos-sabeenshrestha';

async function exploreS3Structure() {
  try {
    console.log('Exploring S3 bucket structure...');
    
    // List all objects (first 1000)
    const listCommand = new ListObjectsV2Command({
      Bucket: BUCKET_NAME,
      MaxKeys: 100, // Limit to see structure
    });
    
    const response = await s3Client.send(listCommand);
    
    if (response.Contents) {
      console.log('\nFound objects in S3:');
      
      const directories = new Set();
      const files = [];
      
      response.Contents.forEach(obj => {
        if (obj.Key) {
          const parts = obj.Key.split('/');
          if (parts.length > 1) {
            directories.add(parts[0]);
          }
          
          // Show some example files
          if (files.length < 20) {
            files.push({
              key: obj.Key,
              size: obj.Size,
              modified: obj.LastModified
            });
          }
        }
      });
      
      console.log('\nTop-level directories:');
      directories.forEach(dir => console.log(`  📁 ${dir}/`));
      
      console.log('\nSample files:');
      files.forEach(file => {
        const sizeKB = Math.round(file.size / 1024);
        console.log(`  📄 ${file.key} (${sizeKB}KB)`);
      });
      
      // Look for image files specifically
      const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.tiff'];
      const imageFiles = response.Contents.filter(obj => {
        const key = obj.Key?.toLowerCase() || '';
        return imageExtensions.some(ext => key.endsWith(ext));
      });
      
      console.log(`\n📸 Found ${imageFiles.length} image files in first 100 objects`);
      
      if (imageFiles.length > 0) {
        console.log('Sample image files:');
        imageFiles.slice(0, 10).forEach(file => {
          console.log(`  🖼️  ${file.Key}`);
        });
      }
    }
    
  } catch (error) {
    console.error('Error exploring S3:', error);
  }
}

exploreS3Structure();