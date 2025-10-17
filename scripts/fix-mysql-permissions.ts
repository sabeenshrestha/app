#!/usr/bin/env tsx
import { config } from 'dotenv'

// Load environment variables from .env file
config()

function showMySQLCommands() {
  console.log('🔧 MySQL User Permission Fix Guide\n')
  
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
    console.log(`   Password: ${password ? '****' : 'NOT SET'}`)
    
    console.log('\n🔑 The issue: MySQL user "root" needs permissions for remote connections')
    console.log('   Current error shows connection from: 172.20.0.1')
    console.log('   But root user is likely only allowed from localhost\n')
    
    console.log('💻 Step 1: Connect to MySQL directly')
    console.log(`   mysql -h ${host} -P ${port} -u ${username} -p`)
    console.log('   (Enter your password when prompted)\n')
    
    console.log('🔍 Step 2: Check current user permissions')
    console.log('   SELECT user, host FROM mysql.user WHERE user="root";')
    console.log('   SHOW GRANTS FOR "root"@"localhost";\n')
    
    console.log('✅ Step 3: Grant permissions for remote connections')
    console.log('   Option A - Allow from any host (less secure):')
    console.log(`   CREATE USER '${username}'@'%' IDENTIFIED BY '${password}';`)
    console.log(`   GRANT ALL PRIVILEGES ON *.* TO '${username}'@'%' WITH GRANT OPTION;`)
    console.log('   FLUSH PRIVILEGES;\n')
    
    console.log('   Option B - Allow from specific network (more secure):')
    console.log(`   CREATE USER '${username}'@'172.20.%' IDENTIFIED BY '${password}';`)
    console.log(`   GRANT ALL PRIVILEGES ON *.* TO '${username}'@'172.20.%' WITH GRANT OPTION;`)
    console.log('   FLUSH PRIVILEGES;\n')
    
    console.log('   Option C - Update existing root user:')
    console.log(`   UPDATE mysql.user SET host='%' WHERE user='${username}' AND host='localhost';`)
    console.log('   FLUSH PRIVILEGES;\n')
    
    console.log('🎯 Step 4: Create the database')
    console.log(`   CREATE DATABASE IF NOT EXISTS \`${databaseName}\`;\n`)
    
    console.log('✨ Step 5: Test the connection')
    console.log('   npm run setup-mysql\n')
    
    console.log('🔐 Alternative: Create a dedicated user for the app')
    console.log(`   CREATE USER 'photo_app'@'%' IDENTIFIED BY 'secure_password';`)
    console.log(`   GRANT ALL PRIVILEGES ON ${databaseName}.* TO 'photo_app'@'%';`)
    console.log('   FLUSH PRIVILEGES;')
    console.log('   Then update your .env file with the new credentials\n')
    
  } catch (error) {
    console.error('❌ Error parsing DATABASE_URL:', error)
  }
}

showMySQLCommands()