#!/bin/bash

# Docker Deployment Script for Pre-built Photo App

echo "🚀 Deploying pre-built Photo App with Docker..."

# Check if .next directory exists (indicating the app was built)
if [ ! -d ".next" ]; then
    echo "❌ Application not built! Please run 'npm run build' first."
    echo "Or use './docker-setup.sh' which will build automatically."
    exit 1
fi

# Check if .next/standalone exists (required for Docker deployment)
if [ ! -d ".next/standalone" ]; then
    echo "❌ Standalone build not found!"
    echo "Make sure your next.config.mjs has 'output: standalone' configured."
    echo "Then run 'npm run build' again."
    exit 1
fi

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

echo "🐳 Building and starting Docker containers..."
docker-compose up -d --build

# Wait for MySQL to be ready
echo "⏳ Waiting for MySQL to be ready..."
sleep 30

# Run Prisma migrations
echo "📊 Running Prisma migrations..."
docker-compose exec photo-app npx prisma migrate deploy

echo "✅ Deployment complete!"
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