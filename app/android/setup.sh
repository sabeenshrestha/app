#!/bin/bash

# Photo Gallery Android App - Setup Script

echo "🚀 Setting up Photo Gallery Android App..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js v16 or higher."
    exit 1
fi

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Please run this script from the android app directory"
    exit 1
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Check if Capacitor CLI is installed globally
if ! command -v cap &> /dev/null; then
    echo "🔧 Installing Capacitor CLI globally..."
    npm install -g @capacitor/cli
fi

# Build the main web app first
echo "🏗️  Building main web application..."
cd ../..
if [ ! -f "package.json" ]; then
    echo "❌ Main app package.json not found. Please ensure you're running from the correct location."
    exit 1
fi

npm install
npm run build

# Return to android directory
cd app/android

# Initialize Capacitor if not already done
if [ ! -d "android" ]; then
    echo "🤖 Adding Android platform..."
    npx cap add android
fi

# Sync the project
echo "🔄 Syncing project..."
npx cap sync

echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Make sure your main Next.js app is running: npm run dev (in main directory)"
echo "2. Start development: npm run dev"
echo "3. Or open in Android Studio: npm run open:android"
echo ""
echo "Happy coding! 📱✨"