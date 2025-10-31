import { CapacitorConfig } from '@capacitor/cli';
import { KeyboardStyle, KeyboardResize } from '@capacitor/keyboard';

const config: CapacitorConfig = {
  appId: 'com.photogallery.app',
  appName: 'Photo Gallery',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    // For development, you can uncomment the line below and set your computer's IP
    // url: 'https://photo.prod.sabeenshrestha.info'
    url: 'http://192.168.100.146:3000'
  },
  android: {
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: true
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#1f2937'
    },
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#1f2937',
      showSpinner: true,
      androidSpinnerStyle: 'large',
      spinnerColor: '#3b82f6'
    },
    Keyboard: {
      resize: KeyboardResize.Body,
      style: KeyboardStyle.Dark,
      resizeOnFullScreen: true
    },
    ScreenOrientation: {
      orientation: 'portrait'
    }
  }
};

export default config;