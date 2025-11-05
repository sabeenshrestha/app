#!/bin/bash

# Simple Docker Compose Deployment Script
# Run this AFTER you've done 'npm run build'

echo "🚀 Deploying with Docker Compose..."
echo "📦 The application will be built inside the Docker container..."

# Create .env file from template if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.docker .env
    echo "⚠️  Please edit the .env file with your actual AWS credentials."
fi

# Create mysql-init directory
mkdir -p mysql-init

# Deploy with docker-compose
echo "🐳 Starting services with docker-compose..."
docker-compose up -d --build

# Wait for MySQL to be ready
echo "⏳ Waiting for MySQL to initialize..."
sleep 30

# Run database migrations
echo "📊 Running Prisma migrations..."
docker-compose exec photo-app npx prisma migrate deploy

echo "✅ Deployment complete!"
echo ""
echo "🌐 Photo App: http://localhost:3000"
echo "🗄️  phpMyAdmin: http://localhost:8080"
echo ""
echo "📋 Database: photo_app"
echo "👤 User: photo_user"
echo "🔑 Password: photo_password"