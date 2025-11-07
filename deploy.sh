#!/bin/bash

# Docker Compose Deployment Script
# Builds the app inside Docker container - no need to run 'npm run build' first!

echo "🚀 Deploying Photo App with Docker Compose..."
echo "📦 Building application inside Docker container..."

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

# Check if Docker Compose is available
if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

# Create .env file from template if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.docker .env
    echo "⚠️  Please edit the .env file with your actual AWS credentials."
fi

# Create mysql-init directory
mkdir -p mysql-init

# Build and deploy with docker-compose
echo "🐳 Building and starting services with docker-compose..."
echo "⏱️  This may take a few minutes for the first build..."
docker-compose up -d --build

# Wait for services to be ready
echo "⏳ Waiting for services to initialize..."
sleep 45

# Check if services are running
echo "🔍 Checking service status..."
docker-compose ps

# Run database migrations
echo "📊 Running Prisma migrations..."
docker-compose exec photo npx prisma migrate deploy

echo "✅ Deployment complete!"
echo ""
echo "🌐 Photo App: http://localhost:3000"
echo "🗄️  phpMyAdmin: http://localhost:8080"
echo ""
echo "📋 Database: photo_app"
echo "👤 User: photo_user"
echo "🔑 Password: photo_password"
echo ""
echo "🔧 Useful commands:"
echo "   docker-compose logs -f          # View all logs"
echo "   docker-compose logs -f photo-app # View app logs only"
echo "   docker-compose down             # Stop services"
echo "   docker-compose restart          # Restart services"
