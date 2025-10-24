# Photo Gallery Android App

A hybrid Android application that wraps the existing Next.js Photo Gallery web app using Capacitor.

## Features

- 📱 Native Android app experience
- 🔄 Full compatibility with existing web functionality
- 🌐 S3 integration for photos and videos
- 📷 Camera access for photo capture
- 🎨 Mobile-optimized UI
- 🚀 Fast performance with native capabilities
- 🎬 **Mobile-optimized video player with fullscreen support**
- 📺 **Cast button for future streaming capabilities**
- ✨ **Touch-friendly video controls with auto-hide**
- 🔙 **Hardware back button support for video navigation**

## Prerequisites

- [Node.js](https://nodejs.org/) (v16 or higher)
- [Android Studio](https://developer.android.com/studio) with Android SDK
- [Java Development Kit (JDK)](https://www.oracle.com/java/technologies/javase-downloads.html) (v11 or higher)
- Existing Next.js Photo Gallery app running

## Setup Instructions

### 1. Install Dependencies

```bash
# Install Capacitor dependencies
npm install

# Install Capacitor CLI globally (if not already installed)
npm install -g @capacitor/cli
```

### 2. Environment Setup

Make sure your main Next.js app (in the parent directory) is properly configured:

```bash
# Navigate to main app directory
cd ../..

# Install dependencies and build
npm install
npm run build

# Start the development server
npm run dev
```

The web app should be running on `http://localhost:3000`

### 3. Android Platform Setup

```bash
# Return to android wrapper directory
cd app/android

# Add Android platform
npx cap add android

# Sync web assets to native project
npx cap sync
```

### 4. Android Studio Configuration

```bash
# Open Android project in Android Studio
npx cap open android
```

In Android Studio:
1. Wait for Gradle sync to complete
2. Install any missing SDK components
3. Create an Android Virtual Device (AVD) or connect a physical device
4. Enable Developer Options and USB Debugging on physical devices

### 5. Development Workflow

#### Development Mode (with live reload)
```bash
# Start development with live reload
npm run dev
```

This will:
- Build the web app
- Start Capacitor with live reload
- Launch on connected device/emulator

#### Production Build
```bash
# Create production build
npm run build
```

#### Useful Commands
```bash
# Sync changes to native project
npm run sync

# Open Android Studio
npm run open:android

# Copy web assets only
npm run copy

# Clean build artifacts
npm run clean

# Check Capacitor configuration
npm run doctor
```

## Configuration

### Capacitor Config (`capacitor.config.ts`)

Key settings:
- `appId`: "com.photogallery.app" (change this for your app)
- `webDir`: "../../out" (points to Next.js build output)
- `server.androidScheme`: "https" (for secure connections)

### Android Permissions

The app includes permissions for:
- Internet access
- Camera access
- File system access
- Network state monitoring

## Mobile Optimizations

### Video Player Enhancements
- **Auto-fullscreen**: Videos automatically enter fullscreen on mobile devices
- **Auto-rotation**: Videos automatically rotate based on their aspect ratio
  - Landscape videos → Auto-rotate to landscape mode
  - Portrait videos → Stay in portrait mode
- **Manual Rotation**: Dedicated rotate button (🔄) to manually toggle orientation
- **Enhanced Cast Support**: 
  - **Prominent Cast Button**: Always-visible floating cast button during video playback
  - **Multiple Cast Options**: Supports Chromecast, AirPlay, and Android native sharing
  - **Visual Feedback**: Animated cast button with connection status indicators
  - **Smart Detection**: Automatically detects available cast devices
- **Touch Controls**: 
  - Single tap to show/hide controls
  - Double tap to toggle fullscreen
  - Auto-hide controls after 3 seconds during playback
- **Hardware Back Button**: Android back button exits fullscreen or closes video
- **Mobile UI**: Optimized control layout for touch interaction
- **Exit Button**: Always-visible exit button in fullscreen mode
- **Orientation Reset**: Automatically resets to portrait when video closes

### Touch Interactions
- Disabled text selection where appropriate
- Prevented zoom on double tap
- Optimized touch targets for mobile (minimum 44px)
- Enhanced video touch handling

### Performance
- Preloaded key API endpoints
- Optimized scrolling behavior
- Efficient iframe communication
- Mobile-specific video loading optimizations

### Native Features
- Status bar styling
- Keyboard handling
- App state management
- Splash screen
- Haptic feedback

## Testing Mobile Video Features

### Video Player Testing Checklist

1. **Basic Video Playback**
   - Open any video in the gallery
   - Verify auto-fullscreen activation
   - Check that custom mobile controls appear

2. **Touch Interactions**
   - Single tap video → Controls should show/hide
   - Double tap video → Should toggle fullscreen
   - Tap floating cast button (📺) → Should show cast options or device selector
   - Tap cast button in controls → Should initiate cast process
   - Tap rotate button (🔄) → Should toggle between portrait/landscape

3. **Auto-Rotation Testing**
   - Open landscape video → Should auto-rotate to landscape
   - Open portrait video → Should stay in portrait
   - Close video → Should reset to portrait orientation

4. **Cast Functionality Testing**
   - **Floating Cast Button**: Should appear in top-left during video playback
   - **Button Animation**: Should pulse with blue glow when cast devices available
   - **Cast Options**: Tap should show Chromecast, AirPlay, or share options
   - **Device Detection**: Button should change appearance based on available devices
   - **Android Share**: Should open native Android share sheet for casting

5. **Control Behavior**
   - Play/pause button functionality
   - Controls auto-hide after 3 seconds during playback
   - Controls stay visible when video is paused
   - Cast button remains visible even when controls hide

6. **Navigation**
   - Exit button (X) should close video and return to gallery
   - Android back button should exit fullscreen or close video
   - Navigation between videos should work (if multiple videos)

7. **Device-Specific Testing**
   - Test on both portrait and landscape orientations
   - Verify behavior on different screen sizes
   - Check performance with various video formats

### Debugging Video Issues

Enable debug mode to see video optimization logs:
```bash
# Enable web debugging in capacitor.config.ts
webContentsDebuggingEnabled: true
```

Then use Chrome DevTools:
1. Open Chrome and go to `chrome://inspect`
2. Find your device/app and click "inspect"
3. Look for console messages starting with 🎬

Common log messages:
- `🎬 Mobile Video Optimization Loading...` - Script initialization
- `🎬 Video player modal detected` - Video player opened
- `🎬 Fullscreen state changed` - Fullscreen toggle events

## Troubleshooting

### Common Issues

1. **Build Errors**
   ```bash
   # Clean and reinstall
   npm run clean
   npm install
   npx cap sync
   ```

2. **Web App Not Loading**
   - Ensure main Next.js app is running on port 3000
   - Check network connectivity between device and development machine
   - Verify `server.url` in capacitor config for external testing

3. **Android Studio Issues**
   - Update Android SDK and tools
   - Check Gradle version compatibility
   - Clear cache: File > Invalidate Caches and Restart

4. **Device Connection**
   - Enable USB debugging
   - Trust computer connection
   - Check ADB connection: `adb devices`

### Development Tips

1. **Live Reload Setup**
   - Use your computer's IP address instead of localhost for external devices
   - Ensure firewall allows connections on port 3000

2. **Debugging**
   - Use Chrome DevTools for web debugging
   - Android Studio Logcat for native logs
   - Enable webContentsDebuggingEnabled in config

3. **Performance Optimization**
   - Monitor memory usage in large photo galleries
   - Implement lazy loading for better performance
   - Use appropriate image compression

## Deployment

### Generate APK
1. Open Android Studio
2. Build > Generate Signed Bundle/APK
3. Follow the signing process
4. Choose APK or AAB format

### Play Store Preparation
1. Update app icons and metadata
2. Configure signing keys
3. Set proper app ID and version
4. Test on multiple devices
5. Prepare store listing assets

## Project Structure

```
android/
├── android/                 # Generated Android project
├── .github/
│   └── copilot-instructions.md
├── capacitor.config.ts     # Capacitor configuration
├── index.html             # Mobile-optimized entry point
├── package.json           # Dependencies and scripts
└── README.md             # This file
```

## Support

For issues related to:
- **Capacitor**: [Capacitor Documentation](https://capacitorjs.com/docs)
- **Android Development**: [Android Developer Docs](https://developer.android.com/docs)
- **Next.js App**: Refer to main app documentation

## License

Same license as the main Photo Gallery application.