// Mobile Video Player Optimization for Photo Gallery App
// This script should be loaded by the main Next.js app when running in Capacitor

(function() {
    'use strict';
    
    // Check if we're running in Capacitor
    const isCapacitor = typeof window.Capacitor !== 'undefined';
    const isMobileUA = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isMobile = isCapacitor || isMobileUA;
    
    console.log('🎬 Mobile Video Optimization Loading...', { isCapacitor, isMobile });
    
    if (!isMobile) {
        console.log('Not mobile environment, skipping video optimization');
        return;
    }
    
    // Mobile video player state
    let mobileVideoState = {
        isFullscreen: false,
        controlsVisible: true,
        controlsTimeout: null,
        currentVideo: null
    };
    
    // Mobile video optimization functions
    window.MobileVideoOptimizer = {
        // Optimize video element for mobile playback
        optimizeVideo: function(videoElement) {
            if (!videoElement) return;
            
            // Set mobile-friendly attributes
            videoElement.setAttribute('playsinline', 'true');
            videoElement.setAttribute('webkit-playsinline', 'true');
            videoElement.setAttribute('preload', 'metadata');
            videoElement.style.width = '100%';
            videoElement.style.height = '100%';
            videoElement.style.objectFit = 'contain';
            
            // Remove default controls
            videoElement.controls = false;
            
            console.log('🎬 Video element optimized for mobile');
        },
        
        // Handle fullscreen for mobile
        enterFullscreen: async function(element) {
            try {
                if (element.requestFullscreen) {
                    await element.requestFullscreen();
                } else if (element.webkitRequestFullscreen) {
                    await element.webkitRequestFullscreen();
                } else if (element.mozRequestFullScreen) {
                    await element.mozRequestFullScreen();
                }
                mobileVideoState.isFullscreen = true;
                return true;
            } catch (error) {
                console.log('Fullscreen failed:', error);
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
                }
                mobileVideoState.isFullscreen = false;
                return true;
            } catch (error) {
                console.log('Exit fullscreen failed:', error);
                return false;
            }
        },
        
        // Show/hide controls with auto-hide
        showControls: function() {
            mobileVideoState.controlsVisible = true;
            
            // Clear existing timeout
            if (mobileVideoState.controlsTimeout) {
                clearTimeout(mobileVideoState.controlsTimeout);
            }
            
            // Auto-hide after 3 seconds if playing
            const videoEl = mobileVideoState.currentVideo;
            if (videoEl && !videoEl.paused) {
                mobileVideoState.controlsTimeout = setTimeout(() => {
                    mobileVideoState.controlsVisible = false;
                    window.dispatchEvent(new CustomEvent('mobileControlsVisibilityChange', {
                        detail: { visible: false }
                    }));
                }, 3000);
            }
            
            window.dispatchEvent(new CustomEvent('mobileControlsVisibilityChange', {
                detail: { visible: true }
            }));
        },
        
        // Screen rotation functions
        rotateToLandscape: async function() {
            if (!isCapacitor) return;
            
            try {
                const { ScreenOrientation } = await import('@capacitor/screen-orientation');
                await ScreenOrientation.lock({ orientation: 'landscape' });
                console.log('🔄 Rotated to landscape orientation');
                return true;
            } catch (error) {
                console.log('⚠️ Landscape rotation failed:', error);
                return false;
            }
        },
        
        rotateToPortrait: async function() {
            if (!isCapacitor) return;
            
            try {
                const { ScreenOrientation } = await import('@capacitor/screen-orientation');
                await ScreenOrientation.lock({ orientation: 'portrait' });
                console.log('🔄 Rotated to portrait orientation');
                return true;
            } catch (error) {
                console.log('⚠️ Portrait rotation failed:', error);
                return false;
            }
        },
        
        unlockOrientation: async function() {
            if (!isCapacitor) return;
            
            try {
                const { ScreenOrientation } = await import('@capacitor/screen-orientation');
                await ScreenOrientation.unlock();
                console.log('🔄 Orientation unlocked');
                return true;
            } catch (error) {
                console.log('⚠️ Unlock orientation failed:', error);
                return false;
            }
        },
        
        getCurrentOrientation: async function() {
            if (!isCapacitor) return 'portrait';
            
            try {
                const { ScreenOrientation } = await import('@capacitor/screen-orientation');
                const orientation = await ScreenOrientation.orientation();
                return orientation.type;
            } catch (error) {
                console.log('⚠️ Get orientation failed:', error);
                return 'portrait';
            }
        },

        // Handle video touch events
        setupVideoTouchHandling: function(videoElement, playerContainer) {
            if (!videoElement || !isMobile) return;
            
            let lastTap = 0;
            
            const handleTouch = (e) => {
                const now = Date.now();
                const timeDiff = now - lastTap;
                
                if (timeDiff < 300 && timeDiff > 0) {
                    // Double tap - toggle fullscreen
                    e.preventDefault();
                    if (mobileVideoState.isFullscreen) {
                        this.exitFullscreen();
                    } else {
                        this.enterFullscreen(videoElement);
                    }
                } else {
                    // Single tap - show controls
                    this.showControls();
                }
                
                lastTap = now;
            };
            
            videoElement.addEventListener('touchend', handleTouch);
            videoElement.addEventListener('click', handleTouch);
            
            // Store reference to current video
            mobileVideoState.currentVideo = videoElement;
            
            // Auto-rotate based on video dimensions when metadata loads
            videoElement.addEventListener('loadedmetadata', async () => {
                const videoWidth = videoElement.videoWidth;
                const videoHeight = videoElement.videoHeight;
                
                if (videoWidth > videoHeight) {
                    // Landscape video - rotate to landscape
                    console.log('🔄 Landscape video detected, auto-rotating to landscape');
                    await this.rotateToLandscape();
                } else {
                    // Portrait video - ensure portrait orientation
                    console.log('🔄 Portrait video detected, ensuring portrait orientation');
                    await this.rotateToPortrait();
                }
            });
            
            console.log('🎬 Touch handling and auto-rotation setup for video element');
        },
        
        // Create mobile-specific UI elements
        createMobileVideoControls: function(videoElement, onClose, onNext, onPrevious) {
            if (!isMobile) return null;
            
            // Create mobile controls container
            const controlsContainer = document.createElement('div');
            controlsContainer.className = 'mobile-video-controls';
            controlsContainer.style.cssText = `
                position: absolute;
                bottom: 20px;
                left: 20px;
                right: 20px;
                background: rgba(0, 0, 0, 0.8);
                backdrop-filter: blur(10px);
                border-radius: 12px;
                padding: 16px;
                z-index: 1000;
                transition: opacity 0.3s ease;
            `;
            
            // Exit button (always visible on mobile)
            const exitButton = document.createElement('button');
            exitButton.innerHTML = '✕';
            exitButton.style.cssText = `
                position: absolute;
                top: 20px;
                right: 20px;
                background: rgba(0, 0, 0, 0.7);
                color: white;
                border: none;
                border-radius: 50%;
                width: 48px;
                height: 48px;
                font-size: 24px;
                z-index: 1001;
                cursor: pointer;
            `;
            exitButton.onclick = onClose;
            
            // Cast button
            const castButton = document.createElement('button');
            castButton.innerHTML = '📺';
            castButton.style.cssText = `
                background: none;
                border: none;
                color: white;
                font-size: 24px;
                padding: 8px;
                cursor: pointer;
                margin-right: 16px;
            `;
            castButton.onclick = () => {
                console.log('Cast button clicked');
                alert('Cast functionality coming soon!');
            };
            
            // Rotate button
            const rotateButton = document.createElement('button');
            rotateButton.innerHTML = '🔄';
            rotateButton.style.cssText = `
                background: none;
                border: none;
                color: white;
                font-size: 20px;
                padding: 8px;
                cursor: pointer;
                margin-right: 16px;
            `;
            rotateButton.onclick = async () => {
                console.log('Rotate button clicked');
                const currentOrientation = await window.MobileVideoOptimizer.getCurrentOrientation();
                
                if (currentOrientation.includes('portrait')) {
                    await window.MobileVideoOptimizer.rotateToLandscape();
                } else {
                    await window.MobileVideoOptimizer.rotateToPortrait();
                }
            };
            
            // Play/pause button
            const playPauseButton = document.createElement('button');
            playPauseButton.innerHTML = videoElement.paused ? '▶️' : '⏸️';
            playPauseButton.style.cssText = `
                background: none;
                border: none;
                color: white;
                font-size: 24px;
                padding: 8px;
                cursor: pointer;
                margin-right: 16px;
            `;
            playPauseButton.onclick = () => {
                if (videoElement.paused) {
                    videoElement.play();
                    playPauseButton.innerHTML = '⏸️';
                } else {
                    videoElement.pause();
                    playPauseButton.innerHTML = '▶️';
                }
            };
            
            // Update play/pause button when video state changes
            videoElement.addEventListener('play', () => {
                playPauseButton.innerHTML = '⏸️';
            });
            videoElement.addEventListener('pause', () => {
                playPauseButton.innerHTML = '▶️';
            });
            
            // Assemble controls
            const controlsRow = document.createElement('div');
            controlsRow.style.cssText = 'display: flex; align-items: center;';
            controlsRow.appendChild(playPauseButton);
            controlsRow.appendChild(castButton);
            controlsRow.appendChild(rotateButton);
            
            controlsContainer.appendChild(controlsRow);
            
            // Listen for controls visibility changes
            window.addEventListener('mobileControlsVisibilityChange', (e) => {
                controlsContainer.style.opacity = e.detail.visible ? '1' : '0';
                exitButton.style.opacity = '1'; // Exit button always visible
            });
            
            return { controlsContainer, exitButton };
        }
    };
    
    // Monitor for VideoPlayer component mounting
    function patchVideoPlayerComponent() {
        // This function will be called when React components are detected
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === 1 && node.querySelector) {
                        // Look for video elements in modal/overlay contexts
                        const videoModal = node.querySelector('[class*="fixed"][class*="inset-0"]');
                        if (videoModal) {
                            const video = videoModal.querySelector('video');
                            if (video) {
                                console.log('🎬 Video player modal detected, applying mobile optimizations');
                                
                                // Apply mobile optimizations
                                window.MobileVideoOptimizer.optimizeVideo(video);
                                
                                // Auto-fullscreen on mobile
                                setTimeout(() => {
                                    if (isMobile) {
                                        window.MobileVideoOptimizer.enterFullscreen(video);
                                    }
                                }, 100);
                                
                                // Setup touch handling
                                window.MobileVideoOptimizer.setupVideoTouchHandling(video, videoModal);
                                
                                // Try to find close button and enhance it for mobile
                                const closeButton = videoModal.querySelector('button[class*="absolute"][class*="top"]');
                                if (closeButton && isMobile) {
                                    closeButton.style.cssText += `
                                        min-width: 48px !important;
                                        min-height: 48px !important;
                                        z-index: 1001 !important;
                                    `;
                                }
                            }
                        }
                    }
                });
            });
        });
        
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
        
        console.log('🎬 Video player observer started');
    }
    
    // Handle fullscreen changes
    function setupFullscreenHandling() {
        document.addEventListener('fullscreenchange', () => {
            const isFullscreen = !!document.fullscreenElement;
            mobileVideoState.isFullscreen = isFullscreen;
            
            console.log('🎬 Fullscreen state changed:', isFullscreen);
            
            // If user exits fullscreen on mobile, close video player and reset orientation
            if (isMobile && !isFullscreen && mobileVideoState.currentVideo) {
                // Reset orientation to portrait when exiting fullscreen
                setTimeout(async () => {
                    await window.MobileVideoOptimizer.unlockOrientation();
                    console.log('🔄 Orientation unlocked after exiting fullscreen');
                }, 200);
                
                // Find the video player modal and close it
                const videoModal = mobileVideoState.currentVideo.closest('[class*="fixed"][class*="inset-0"]');
                if (videoModal) {
                    const closeButton = videoModal.querySelector('button');
                    if (closeButton) {
                        setTimeout(() => closeButton.click(), 100);
                    }
                }
            }
        });
        
        // Monitor for video modal removal (when user closes video)
        const modalObserver = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.removedNodes.forEach((node) => {
                    if (node.nodeType === 1 && node.classList && node.classList.contains('fixed')) {
                        // Video modal was removed, reset orientation
                        if (mobileVideoState.currentVideo) {
                            console.log('🎬 Video modal closed, resetting orientation');
                            setTimeout(async () => {
                                await window.MobileVideoOptimizer.unlockOrientation();
                                mobileVideoState.currentVideo = null;
                                console.log('🔄 Orientation reset to default after video close');
                            }, 300);
                        }
                    }
                });
            });
        });
        
        modalObserver.observe(document.body, {
            childList: true,
            subtree: true
        });
    }
    
    // Add mobile-specific CSS
    function addMobileStyles() {
        const style = document.createElement('style');
        style.textContent = `
            /* Mobile video player optimizations */
            @media (max-width: 768px) {
                /* Ensure video modals take full screen */
                [class*="fixed"][class*="inset-0"] {
                    background: black !important;
                }
                
                /* Optimize video elements for mobile */
                [class*="fixed"][class*="inset-0"] video {
                    width: 100% !important;
                    height: 100% !important;
                    object-fit: contain !important;
                }
                
                /* Hide default video controls */
                video::-webkit-media-controls {
                    display: none !important;
                }
                
                /* Ensure buttons are touch-friendly */
                [class*="fixed"][class*="inset-0"] button {
                    min-width: 44px !important;
                    min-height: 44px !important;
                }
                
                /* Hide navigation arrows on mobile when in fullscreen */
                [class*="fixed"][class*="inset-0"]:fullscreen [class*="absolute"][class*="left"],
                [class*="fixed"][class*="inset-0"]:fullscreen [class*="absolute"][class*="right"] {
                    display: none !important;
                }
            }
            
            /* Orientation-specific optimizations */
            @media (orientation: landscape) and (max-width: 812px) {
                /* Landscape mode optimizations */
                .mobile-video-controls {
                    bottom: 10px !important;
                    left: 10px !important;
                    right: 10px !important;
                    padding: 12px !important;
                }
                
                /* Ensure fullscreen video uses full space in landscape */
                [class*="fixed"][class*="inset-0"] video {
                    width: 100vw !important;
                    height: 100vh !important;
                    object-fit: contain !important;
                }
                
                /* Hide status bar area in landscape fullscreen */
                [class*="fixed"][class*="inset-0"]:fullscreen {
                    padding: 0 !important;
                    margin: 0 !important;
                }
            }
            
            @media (orientation: portrait) {
                /* Portrait mode optimizations */
                .mobile-video-controls {
                    bottom: 20px !important;
                    left: 20px !important;
                    right: 20px !important;
                }
                
                /* Center video content in portrait */
                [class*="fixed"][class*="inset-0"] {
                    display: flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                }
            }
        `;
        document.head.appendChild(style);
        console.log('🎬 Mobile styles added');
    }
    
    // Initialize mobile video optimizations
    function initializeMobileVideo() {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                addMobileStyles();
                patchVideoPlayerComponent();
                setupFullscreenHandling();
                console.log('✅ Mobile video optimizations initialized');
            });
        } else {
            addMobileStyles();
            patchVideoPlayerComponent();
            setupFullscreenHandling();
            console.log('✅ Mobile video optimizations initialized');
        }
    }
    
    // Start initialization
    initializeMobileVideo();
    
    console.log('🎬 Mobile Video Optimizer loaded successfully');
})();