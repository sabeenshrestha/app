#!/bin/bash

# Docker Setup Script for Photo App

echo "🚀 Setting up Photo App with Docker..."

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    echo "Visit: https://docs.docker.com/get-docker/"
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

# Create .env file from template if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.docker .env
    echo "⚠️  Please edit the .env file with your actual AWS credentials and other settings."
fi

# Create mysql-init directory for database initialization scripts
mkdir -p mysql-init

# Install dependencies and build the Next.js app
echo "📦 Installing dependencies..."
npm install

echo "🏗️  Building Next.js application..."
npm run build

# Check if build was successful
if [ ! -d ".next" ]; then
    echo "❌ Build failed! .next directory not found."
    exit 1
fi

echo "🐳 Building and starting Docker containers..."
docker-compose up -d --build

# Wait for MySQL to be ready
echo "⏳ Waiting for MySQL to be ready..."
sleep 30

# Run Prisma migrations
echo "📊 Running Prisma migrations..."
docker-compose exec photo-app npx prisma migrate deploy

# Generate Prisma client (in case it's needed)
echo "🔧 Generating Prisma client..."
docker-compose exec photo-app npx prisma generate

echo "✅ Setup complete!"
echo ""
echo "🌐 Your photo app is running at: http://localhost:3000"
echo "🗄️  phpMyAdmin is available at: http://localhost:8080"
echo ""
echo "📋 Database credentials:"
echo "   - Host: localhost:3306"
echo "   - Database: photo_app"
echo "   - Username: photo_user"
echo "   - Password: photo_password"
echo ""
echo "🔧 Useful commands:"
echo "   - View logs: docker-compose logs -f"
echo "   - Stop containers: docker-compose down"
echo "   - Restart containers: docker-compose restart"
echo "   - Access app container: docker-compose exec photo-app sh"
echo ""
echo "⚠️  Don't forget to:"
echo "   1. Edit .env file with your AWS S3 credentials"
echo "   2. Create your S3 bucket and configure permissions"