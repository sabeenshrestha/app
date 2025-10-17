#!/usr/bin/env tsx
import { config } from 'dotenv'
import mysql from 'mysql2/promise'

// Load environment variables from .env file
config()

async function setupMySQLDatabase() {
  console.log('🔧 Setting up MySQL database for photo app...')
  
  // Parse the DATABASE_URL to extract connection details
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    console.error('❌ DATABASE_URL not found in environment variables')
    process.exit(1)
  }
  
  console.log('📝 Current DATABASE_URL:', databaseUrl.replace(/:[^:@]*@/, ':****@'))
  
  try {
    // Parse the URL
    const url = new URL(databaseUrl)
    const host = url.hostname
    const port = parseInt(url.port) || 3306
    const username = url.username
    const password = decodeURIComponent(url.password || '')
    const databaseName = url.pathname.slice(1) // Remove leading '/'
    
    console.log(`\n🔌 Connection details:`)
    console.log(`   Host: ${host}`)
    console.log(`   Port: ${port}`)
    console.log(`   Username: ${username}`)
    console.log(`   Database: ${databaseName}`)
    
    // First, connect without specifying the database to create it if it doesn't exist
    console.log('\n🔌 Connecting to MySQL server...')
    const connection = await mysql.createConnection({
      host,
      port,
      user: username,
      password,
    })
    
    console.log('✅ Connected to MySQL server')
    
    // Create database if it doesn't exist using query() instead of execute()
    console.log(`🗄️  Creating database '${databaseName}' if it doesn't exist...`)
    try {
      await connection.query(`CREATE DATABASE IF NOT EXISTS \`${databaseName}\``)
      console.log(`✅ Database '${databaseName}' is ready`)
    } catch (createError: any) {
      if (createError.code === 'ER_DB_CREATE_EXISTS') {
        console.log(`✅ Database '${databaseName}' already exists`)
      } else {
        throw createError
      }
    }
    
    // Test connection to the specific database
    await connection.query(`USE \`${databaseName}\``)
    console.log(`✅ Successfully connected to database '${databaseName}'`)
    
    // Test basic operations
    console.log('🧪 Testing basic database operations...')
    const [rows] = await connection.query('SELECT 1 as test')
    console.log('✅ Database is responding correctly')
    
    await connection.end()
    
    console.log('\n🎉 MySQL setup completed successfully!')
    console.log('\nNext steps:')
    console.log('1. Run: npm run prisma:migrate')
    console.log('2. Run: npm run prisma:generate')
    console.log('3. Run: npm run create-sample-data (optional)')
    console.log('4. Run: npm run dev')
    
  } catch (error) {
    console.error('❌ Error setting up MySQL:', error)
    
    if (error instanceof Error) {
      if (error.message.includes('ECONNREFUSED')) {
        console.log('\n💡 MySQL connection refused. Please check:')
        console.log('   - MySQL server is running')
        console.log('   - Correct host and port in DATABASE_URL')
        console.log('   - Firewall settings')
      } else if (error.message.includes('Access denied')) {
        console.log('\n💡 Access denied. Please check:')
        console.log('   - Username and password in DATABASE_URL')
        console.log('   - User has necessary privileges')
      } else if (error.message.includes('Unknown database')) {
        console.log('\n💡 Database does not exist and could not be created')
        console.log('   - Check if user has CREATE privileges')
      } else if (error.message.includes('prepared statement protocol')) {
        console.log('\n💡 Prepared statement protocol error')
        console.log('   - This usually happens with certain MySQL versions/configurations')
        console.log('   - Try connecting directly: mysql -h host -P port -u user -p')
      }
    }
    
    process.exit(1)
  }
}

setupMySQLDatabase().catch(console.error)