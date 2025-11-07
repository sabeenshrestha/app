#!/bin/bash

# Build and Deploy Script for Photo App

echo "🚀 Building and deploying Photo App..."

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ package.json not found. Please run this script from the project root."
    exit 1
fi

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Build the Next.js application
echo "🏗️  Building Next.js application..."
npm run build

# Check if build was successful
if [ ! -d ".next" ]; then
    echo "❌ Build failed! .next directory not found."
    exit 1
fi

# Check if standalone build exists
if [ ! -d ".next/standalone" ]; then
    echo "❌ Standalone build not found!"
    echo "Make sure your next.config.mjs has 'output: standalone' configured."
    exit 1
fi

echo "✅ Build successful!"

# Ask if user wants to deploy with Docker
read -p "🐳 Do you want to deploy with Docker now? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "🚀 Starting Docker deployment..."
    ./docker-deploy.sh
else
    echo "✅ Build complete! You can deploy later with './docker-deploy.sh'"
    echo ""
    echo "Or run manually:"
    echo "  npm start                 # Start in development mode"
    echo "  NODE_ENV=production npm start  # Start in production mode"
fi