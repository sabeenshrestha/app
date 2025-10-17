#!/usr/bin/env tsx
import { config } from 'dotenv'

// Load environment variables from .env file
config()

function showPrismaMigrateFixCommands() {
  console.log('🔧 Prisma Migrate Permission Fix Guide\n')
  
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    console.error('❌ DATABASE_URL not found in environment variables')
    process.exit(1)
  }
  
  try {
    const url = new URL(databaseUrl)
    const host = url.hostname
    const port = parseInt(url.port) || 3306
    const username = url.username
    const password = decodeURIComponent(url.password || '')
    const databaseName = url.pathname.slice(1)
    
    console.log('📋 Current connection details:')
    console.log(`   Host: ${host}:${port}`)
    console.log(`   Username: ${username}`)
    console.log(`   Database: ${databaseName}`)
    
    console.log('\n🔑 The issue: Prisma Migrate needs to create a "shadow database"')
    console.log('   This requires additional permissions for the user\n')
    
    console.log('💻 Step 1: Connect to MySQL as an admin user')
    console.log(`   mysql -h ${host} -P ${port} -u root -p`)
    console.log('   (Use root or another user with GRANT privileges)\n')
    
    console.log('✅ Step 2: Grant additional permissions to the photo_app user')
    console.log('   -- Allow creating databases (for shadow database)')
    console.log(`   GRANT CREATE ON *.* TO '${username}'@'%';`)
    console.log('   ')
    console.log('   -- Allow dropping databases (for cleanup)')
    console.log(`   GRANT DROP ON *.* TO '${username}'@'%';`)
    console.log('   ')
    console.log('   -- Apply changes')
    console.log('   FLUSH PRIVILEGES;\n')
    
    console.log('🎯 Alternative Solution 1: Disable shadow database (development only)')
    console.log('   Add this to your .env file:')
    console.log('   PRISMA_MIGRATE_SKIP_SEED=true')
    console.log('   ')
    console.log('   Then run migration with --skip-generate:')
    console.log('   npx prisma migrate dev --skip-generate --skip-seed\n')
    
    console.log('🎯 Alternative Solution 2: Use db push instead of migrate')
    console.log('   For development, you can use:')
    console.log('   npx prisma db push')
    console.log('   This applies changes directly without migrations\n')
    
    console.log('🎯 Alternative Solution 3: Create a more privileged user')
    console.log('   -- Connect as root and create a new user:')
    console.log(`   CREATE USER 'photo_app_admin'@'%' IDENTIFIED BY '${password}';`)
    console.log(`   GRANT ALL PRIVILEGES ON *.* TO 'photo_app_admin'@'%' WITH GRANT OPTION;`)
    console.log('   FLUSH PRIVILEGES;')
    console.log('   ')
    console.log('   -- Update your .env file:')
    console.log(`   DATABASE_URL="mysql://photo_app_admin:${password}@${host}:${port}/${databaseName}"\n`)
    
    console.log('🚀 After fixing permissions, try:')
    console.log('   npm run prisma:migrate')
    console.log('   npm run prisma:generate')
    
  } catch (error) {
    console.error('❌ Error parsing DATABASE_URL:', error)
  }
}

showPrismaMigrateFixCommands()