// Mobile-specific configuration and utilities for the Photo Gallery Android app

class MobileConfig {
    constructor() {
        this.isCapacitor = window.Capacitor !== undefined;
        this.isAndroid = this.isCapacitor && window.Capacitor.getPlatform() === 'android';
        this.init();
    }

    async init() {
        if (!this.isCapacitor) return;

        try {
            // Configure status bar
            const { StatusBar } = await import('@capacitor/status-bar');
            await StatusBar.setStyle({ style: 'DARK' });
            await StatusBar.setBackgroundColor({ color: '#1f2937' });

            // Configure keyboard
            const { Keyboard } = await import('@capacitor/keyboard');
            Keyboard.addListener('keyboardWillShow', (info) => {
                this.handleKeyboardShow(info.keyboardHeight);
            });
            Keyboard.addListener('keyboardWillHide', () => {
                this.handleKeyboardHide();
            });

            // Configure app lifecycle
            const { App } = await import('@capacitor/app');
            App.addListener('appStateChange', (state) => {
                this.handleAppStateChange(state.isActive);
            });

            // Configure haptics for better UX
            const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
            window.mobileHaptic = {
                light: () => Haptics.impact({ style: ImpactStyle.Light }),
                medium: () => Haptics.impact({ style: ImpactStyle.Medium }),
                heavy: () => Haptics.impact({ style: ImpactStyle.Heavy })
            };

            console.log('✅ Mobile configuration initialized');
        } catch (error) {
            console.warn('⚠️ Some mobile features may not be available:', error);
        }
    }

    handleKeyboardShow(keyboardHeight) {
        document.body.style.transform = `translateY(-${Math.min(keyboardHeight / 4, 100)}px)`;
        document.body.style.transition = 'transform 0.3s ease';
    }

    handleKeyboardHide() {
        document.body.style.transform = 'translateY(0)';
        document.body.style.transition = 'transform 0.3s ease';
    }

    handleAppStateChange(isActive) {
        if (isActive) {
            // App became active - refresh data if needed
            window.postMessage({ type: 'APP_RESUMED' }, '*');
        } else {
            // App went to background - save state if needed
            window.postMessage({ type: 'APP_PAUSED' }, '*');
            
            // Reset orientation when app goes to background
            this.resetOrientationOnBackground();
        }
    }

    // Reset orientation when app goes to background
    async resetOrientationOnBackground() {
        try {
            if (this.isCapacitor) {
                const { ScreenOrientation } = await import('@capacitor/screen-orientation');
                await ScreenOrientation.unlock();
                console.log('🔄 Orientation unlocked on app background');
            }
        } catch (error) {
            console.log('⚠️ Failed to reset orientation:', error);
        }
    }

    // Video player utilities for mobile
    static videoPlayer = {
        // Check if device supports fullscreen video
        supportsFullscreen: function() {
            return !!(document.fullscreenEnabled || 
                      document.webkitFullscreenEnabled || 
                      document.mozFullScreenEnabled ||
                      document.msFullscreenEnabled);
        },
        
        // Request fullscreen for video element
        requestFullscreen: async function(element) {
            try {
                if (element.requestFullscreen) {
                    await element.requestFullscreen();
                } else if (element.webkitRequestFullscreen) {
                    await element.webkitRequestFullscreen();
                } else if (element.mozRequestFullScreen) {
                    await element.mozRequestFullScreen();
                } else if (element.msRequestFullscreen) {
                    await element.msRequestFullscreen();
                }
                return true;
            } catch (error) {
                console.log('Fullscreen request failed:', error);
                return false;
            }
        },
        
        // Exit fullscreen
        exitFullscreen: async function() {
            try {
                if (document.exitFullscreen) {
                    await document.exitFullscreen();
                } else if (document.webkitExitFullscreen) {
                    await document.webkitExitFullscreen();
                } else if (document.mozCancelFullScreen) {
                    await document.mozCancelFullScreen();
                } else if (document.msExitFullscreen) {
                    await document.msExitFullscreen();
                }
                return true;
            } catch (error) {
                console.log('Exit fullscreen failed:', error);
                return false;
            }
        },
        
        // Optimize video element for mobile playback
        optimizeVideoElement: function(videoElement) {
            if (videoElement) {
                videoElement.setAttribute('playsinline', 'true');
                videoElement.setAttribute('webkit-playsinline', 'true');
                videoElement.setAttribute('preload', 'metadata');
                videoElement.style.width = '100%';
                videoElement.style.height = '100%';
                videoElement.style.objectFit = 'contain';
            }
        },
        
        // Handle mobile video player controls
        setupMobileVideoControls: function(videoElement, options = {}) {
            if (!videoElement) return;
            
            const {
                autoHideControls = true,
                hideDelay = 3000,
                onFullscreenChange = null,
                onControlsToggle = null
            } = options;
            
            let controlsTimeout;
            let controlsVisible = true;
            
            const showControls = () => {
                controlsVisible = true;
                if (onControlsToggle) onControlsToggle(true);
                
                if (autoHideControls && videoElement.playing) {
                    clearTimeout(controlsTimeout);
                    controlsTimeout = setTimeout(() => {
                        controlsVisible = false;
                        if (onControlsToggle) onControlsToggle(false);
                    }, hideDelay);
                }
            };
            
            const hideControls = () => {
                controlsVisible = false;
                if (onControlsToggle) onControlsToggle(false);
            };
            
            // Touch/click to show controls
            videoElement.addEventListener('click', showControls);
            videoElement.addEventListener('touchstart', showControls);
            
            // Show controls when video is paused
            videoElement.addEventListener('pause', showControls);
            
            // Auto-hide when playing
            videoElement.addEventListener('play', () => {
                if (autoHideControls) {
                    controlsTimeout = setTimeout(hideControls, hideDelay);
                }
            });
            
            // Fullscreen change handling
            document.addEventListener('fullscreenchange', () => {
                const isFullscreen = !!document.fullscreenElement;
                if (onFullscreenChange) onFullscreenChange(isFullscreen);
            });
            
            return {
                showControls,
                hideControls,
                destroy: () => {
                    clearTimeout(controlsTimeout);
                    videoElement.removeEventListener('click', showControls);
                    videoElement.removeEventListener('touchstart', showControls);
                    videoElement.removeEventListener('pause', showControls);
                }
            };
        }
    };

    // Utility methods for mobile optimization
    static optimizeForMobile() {
        // Disable selection where not needed
        document.addEventListener('selectstart', (e) => {
            if (!e.target.matches('input, textarea, [contenteditable]')) {
                e.preventDefault();
            }
        });

        // Prevent zoom on double tap
        let lastTouchEnd = 0;
        document.addEventListener('touchend', (event) => {
            const now = Date.now();
            if (now - lastTouchEnd <= 300) {
                event.preventDefault();
            }
            lastTouchEnd = now;
        }, false);

        // Optimize touch scrolling
        document.addEventListener('touchmove', (e) => {
            // Allow scrolling in scrollable containers
            let element = e.target;
            while (element) {
                const style = window.getComputedStyle(element);
                if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
                    return; // Allow scrolling
                }
                element = element.parentElement;
            }
        }, { passive: true });
    }

    // File handling utilities for mobile
    static async handleFileDownload(url, filename) {
        if (window.Capacitor) {
            try {
                const { Filesystem, Directory } = await import('@capacitor/filesystem');
                const { Share } = await import('@capacitor/share');
                
                // Download file to device
                const response = await fetch(url);
                const blob = await response.blob();
                const base64 = await MobileConfig.blobToBase64(blob);
                
                const result = await Filesystem.writeFile({
                    path: filename,
                    data: base64,
                    directory: Directory.Documents
                });
                
                // Share the file
                await Share.share({
                    title: 'Photo Gallery Export',
                    text: `Downloaded ${filename}`,
                    url: result.uri
                });
                
                return result;
            } catch (error) {
                console.error('Download failed:', error);
                throw error;
            }
        } else {
            // Fallback for web
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            link.click();
        }
    }

    static blobToBase64(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const base64 = reader.result.split(',')[1];
                resolve(base64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    }

    // Network status monitoring
    static async setupNetworkMonitoring() {
        if (window.Capacitor) {
            try {
                const { Network } = await import('@capacitor/network');
                
                const status = await Network.getStatus();
                MobileConfig.handleNetworkChange(status);
                
                Network.addListener('networkStatusChange', (status) => {
                    MobileConfig.handleNetworkChange(status);
                });
            } catch (error) {
                console.warn('Network monitoring not available:', error);
            }
        }
    }

    static handleNetworkChange(status) {
        const isOnline = status.connected;
        const connectionType = status.connectionType;
        
        // Notify the web app about network changes
        window.postMessage({
            type: 'NETWORK_STATUS_CHANGED',
            isOnline,
            connectionType
        }, '*');
        
        // Update UI to reflect network status
        document.body.classList.toggle('offline', !isOnline);
        
        if (!isOnline) {
            MobileConfig.showNetworkMessage('You are offline. Some features may be limited.');
        }
    }

    static showNetworkMessage(message) {
        // Create or update network status message
        let messageEl = document.getElementById('network-status-message');
        if (!messageEl) {
            messageEl = document.createElement('div');
            messageEl.id = 'network-status-message';
            messageEl.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                background: #ef4444;
                color: white;
                padding: 8px 16px;
                text-align: center;
                font-size: 14px;
                z-index: 10000;
                transform: translateY(-100%);
                transition: transform 0.3s ease;
            `;
            document.body.appendChild(messageEl);
        }
        
        messageEl.textContent = message;
        messageEl.style.transform = 'translateY(0)';
        
        // Auto hide after 5 seconds
        setTimeout(() => {
            if (messageEl) {
                messageEl.style.transform = 'translateY(-100%)';
            }
        }, 5000);
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.mobileConfig = new MobileConfig();
    MobileConfig.optimizeForMobile();
    MobileConfig.setupNetworkMonitoring();
});

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MobileConfig;
}