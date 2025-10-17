# MySQL Setup Guide for Photo App

## Prerequisites

1. **Install MySQL Server**
   ```bash
   # macOS (using Homebrew)
   brew install mysql
   brew services start mysql
   
   # Or download from: https://dev.mysql.com/downloads/mysql/
   ```

2. **Secure MySQL Installation**
   ```bash
   mysql_secure_installation
   ```

## Setup Steps

### 1. Update Database Connection

Edit your `.env` file with your MySQL credentials:

```env
# Replace with your actual MySQL credentials
DATABASE_URL="mysql://username:password@localhost:3306/photo_app"
```

**Common examples:**
- Local MySQL: `mysql://root:your_password@localhost:3306/photo_app`
- Remote MySQL: `mysql://user:pass@your-server.com:3306/photo_app`
- MySQL with custom port: `mysql://user:pass@localhost:3307/photo_app`

### 2. Create Database and Test Connection

```bash
npm run setup-mysql
```

This script will:
- Connect to your MySQL server
- Create the `photo_app` database if it doesn't exist
- Test the connection

### 3. Run Migrations

```bash
npm run prisma:migrate
```

This will:
- Create the initial migration for MySQL
- Apply the schema to your database
- Generate the Prisma client

### 4. Generate Prisma Client

```bash
npm run prisma:generate
```

### 5. Add Sample Data (Optional)

```bash
npm run create-sample-data
```

### 6. Start the Application

```bash
npm run dev
```

## Troubleshooting

### Connection Issues

**Error: ECONNREFUSED**
- Make sure MySQL server is running: `brew services start mysql`
- Check if MySQL is listening on the correct port: `lsof -i :3306`

**Error: Access denied**
- Verify username and password in DATABASE_URL
- Make sure the user exists and has necessary privileges

**Error: Unknown database**
- Run `npm run setup-mysql` to create the database
- Or manually create it: `CREATE DATABASE photo_app;`

### Common MySQL Commands

```sql
-- Connect to MySQL
mysql -u root -p

-- Show databases
SHOW DATABASES;

-- Create database
CREATE DATABASE photo_app;

-- Create user (if needed)
CREATE USER 'photo_user'@'localhost' IDENTIFIED BY 'secure_password';
GRANT ALL PRIVILEGES ON photo_app.* TO 'photo_user'@'localhost';
FLUSH PRIVILEGES;

-- Use database
USE photo_app;

-- Show tables
SHOW TABLES;
```

## Migration from SQLite

Your current SQLite data will not be automatically migrated. If you have important data:

1. Export data from SQLite first
2. Set up MySQL as above
3. Import the data manually or recreate it

The app will start fresh with the new MySQL database.