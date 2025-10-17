#!/usr/bin/env tsx
import { config } from 'dotenv'
import mysql from 'mysql2/promise'

// Load environment variables from .env file
config()

async function troubleshootMySQL() {
  console.log('🔍 MySQL Connection Troubleshooting\n')
  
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
    const password = url.password
    const databaseName = url.pathname.slice(1)
    
    console.log(`\n🔌 Connection details:`)
    console.log(`   Host: ${host}`)
    console.log(`   Port: ${port}`)
    console.log(`   Username: ${username}`)
    console.log(`   Password: ${password ? '****' : 'NOT SET'}`)
    console.log(`   Database: ${databaseName}`)
    
    // Test different connection scenarios
    console.log('\n🧪 Testing connection scenarios...\n')
    
    // Scenario 1: Connect to specified host/port
    console.log(`1️⃣ Testing connection to ${host}:${port}`)
    try {
      const connection1 = await mysql.createConnection({
        host,
        port,
        user: username,
        password,
        connectTimeout: 5000
      })
      console.log('✅ Connection successful!')
      await connection1.end()
    } catch (error: any) {
      console.log('❌ Connection failed:', error.message)
      
      if (error.code === 'ECONNREFUSED') {
        console.log('   💡 Suggestion: MySQL server might not be running on this host/port')
      } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
        console.log('   💡 Suggestion: Check username/password or user privileges')
      }
    }
    
    // Scenario 2: Try localhost if using 127.0.0.1
    if (host === '127.0.0.1') {
      console.log('\n2️⃣ Testing connection to localhost (alternative)')
      try {
        const connection2 = await mysql.createConnection({
          host: 'localhost',
          port,
          user: username,
          password,
          connectTimeout: 5000
        })
        console.log('✅ Localhost connection successful!')
        await connection2.end()
      } catch (error: any) {
        console.log('❌ Localhost connection failed:', error.message)
      }
    }
    
    // Scenario 3: Try default port 3306 if using custom port
    if (port !== 3306) {
      console.log('\n3️⃣ Testing connection on default port 3306')
      try {
        const connection3 = await mysql.createConnection({
          host,
          port: 3306,
          user: username,
          password,
          connectTimeout: 5000
        })
        console.log('✅ Default port connection successful!')
        await connection3.end()
      } catch (error: any) {
        console.log('❌ Default port connection failed:', error.message)
      }
    }
    
    // Scenario 4: Try without password
    console.log('\n4️⃣ Testing connection without password')
    try {
      const connection4 = await mysql.createConnection({
        host,
        port,
        user: username,
        connectTimeout: 5000
      })
      console.log('✅ No-password connection successful!')
      await connection4.end()
    } catch (error: any) {
      console.log('❌ No-password connection failed:', error.message)
    }
    
  } catch (error) {
    console.error('❌ Error during troubleshooting:', error)
  }
  
  console.log('\n💡 Common Solutions:')
  console.log('   1. Check if MySQL server is running:')
  console.log('      • brew services list | grep mysql')
  console.log('      • brew services start mysql')
  console.log('   ')
  console.log('   2. Check MySQL is listening on the correct port:')
  console.log('      • lsof -i :3307 (or your port)')
  console.log('      • netstat -an | grep 3307')
  console.log('   ')
  console.log('   3. Check MySQL user and privileges:')
  console.log('      • mysql -u root -p')
  console.log('      • SELECT user, host FROM mysql.user WHERE user="root";')
  console.log('      • SHOW GRANTS FOR "root"@"localhost";')
  console.log('   ')
  console.log('   4. Create/update MySQL user:')
  console.log('      • CREATE USER "root"@"%" IDENTIFIED BY "your_password";')
  console.log('      • GRANT ALL PRIVILEGES ON *.* TO "root"@"%" WITH GRANT OPTION;')
  console.log('      • FLUSH PRIVILEGES;')
  console.log('   ')
  console.log('   5. If using Docker MySQL:')
  console.log('      • Check container is running: docker ps')
  console.log('      • Check port mapping: docker port mysql_container')
  console.log('      • Use 127.0.0.1 instead of localhost')
}

troubleshootMySQL().catch(console.error)