// Mobile Video Player Optimization for Photo Gallery App
// This script should be loaded by the main Next.js app when running in Capacitor

(function() {
    'use strict';
    
    // Check if we're running in Capacitor
    const isCapacitor = typeof window.Capacitor !== 'undefined';
    const isMobileUA = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isMobile = isCapacitor || isMobileUA;
    
    console.log('🎬 Mobile Video Optimization Loading...', { isCapacitor, isMobile });
    console.log('🔍 Debug: User Agent:', navigator.userAgent);
    console.log('🔍 Debug: Window Capacitor:', typeof window.Capacitor);
    
    if (!isMobile) {
        console.log('Not mobile environment, skipping video optimization');
        return;
    }
    
    console.log('✅ Mobile environment detected, proceeding with optimization');
    
    // Add visual debug indicator
    const debugDiv = document.createElement('div');
    debugDiv.innerHTML = '📱 Mobile Video Optimizer Active';
    debugDiv.style.cssText = `
        position: fixed;
        top: 10px;
        right: 10px;
        background: rgba(0, 255, 0, 0.8);
        color: black;
        padding: 8px 12px;
        border-radius: 4px;
        font-size: 12px;
        font-weight: bold;
        z-index: 99999;
        border: 1px solid black;
    `;
    document.body.appendChild(debugDiv);
    
    // Remove debug indicator after 5 seconds
    setTimeout(() => {
        if (debugDiv.parentNode) {
            debugDiv.remove();
        }
    }, 5000);
    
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

        // Cast functionality
        detectCastDevices: async function() {
            console.log('🔍 Detecting cast devices...');
            
            // Check for Chrome Cast API
            if (window.chrome && window.chrome.cast) {
                try {
                    const sessionRequest = new chrome.cast.SessionRequest(chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID);
                    const apiConfig = new chrome.cast.ApiConfig(sessionRequest, 
                        (session) => console.log('Cast session started:', session),
                        (error) => console.log('Cast session error:', error)
                    );
                    await chrome.cast.initialize(apiConfig);
                    return true;
                } catch (error) {
                    console.log('Chrome Cast not available:', error);
                }
            }
            
            // Check for AirPlay (iOS Safari)
            if (window.WebKitPlaybackTargetAvailabilityEvent) {
                return true;
            }
            
            // Check for DLNA/UPnP devices (Android)
            if (navigator.share && isCapacitor) {
                return true;
            }
            
            return false;
        },

        updateCastButtonState: async function(castButton) {
            const hasDevices = await this.detectCastDevices();
            
            if (hasDevices) {
                castButton.style.background = 'rgba(33, 150, 243, 0.8)';
                castButton.style.borderColor = 'rgba(33, 150, 243, 1)';
                castButton.innerHTML = '📺';
                castButton.title = 'Cast to TV';
            } else {
                castButton.style.background = 'rgba(255, 255, 255, 0.1)';
                castButton.style.borderColor = 'rgba(255, 255, 255, 0.3)';
                castButton.innerHTML = '📺';
                castButton.title = 'No cast devices found';
            }
        },

        handleCastRequest: async function(videoElement) {
            console.log('📺 Initiating cast request...');
            
            if (!videoElement) {
                console.log('❌ No video element provided for casting');
                return;
            }
            
            const videoSrc = videoElement.src || videoElement.getAttribute('src');
            const videoTitle = videoElement.closest('[class*="modal"]')?.querySelector('[class*="title"]')?.textContent || 'Video';
            
            // Try Chrome Cast first
            if (await this.tryChromecast(videoSrc, videoTitle)) {
                console.log('✅ Successfully initiated Chromecast');
                return;
            }
            
            // Try AirPlay
            if (await this.tryAirPlay(videoElement)) {
                console.log('✅ Successfully initiated AirPlay');
                return;
            }
            
            // Try Android native sharing
            if (await this.tryAndroidShare(videoSrc, videoTitle)) {
                console.log('✅ Successfully initiated Android share');
                return;
            }
            
            // Fallback - show manual instructions
            this.showCastInstructions(videoSrc);
        },

        tryChromecast: async function(videoSrc, videoTitle) {
            if (!window.chrome || !window.chrome.cast) {
                return false;
            }
            
            try {
                const session = chrome.cast.Session.getSessionById('default');
                if (!session) {
                    // Request new session
                    await new Promise((resolve, reject) => {
                        chrome.cast.requestSession((session) => {
                            this.loadMediaToChromecast(session, videoSrc, videoTitle);
                            resolve(session);
                        }, reject);
                    });
                } else {
                    this.loadMediaToChromecast(session, videoSrc, videoTitle);
                }
                return true;
            } catch (error) {
                console.log('Chromecast failed:', error);
                return false;
            }
        },

        loadMediaToChromecast: function(session, videoSrc, videoTitle) {
            const mediaInfo = new chrome.cast.media.MediaInfo(videoSrc, 'video/mp4');
            mediaInfo.metadata = new chrome.cast.media.GenericMediaMetadata();
            mediaInfo.metadata.title = videoTitle;
            
            const request = new chrome.cast.media.LoadRequest(mediaInfo);
            session.loadMedia(request, 
                () => console.log('✅ Media loaded to Chromecast'),
                (error) => console.log('❌ Failed to load media:', error)
            );
        },

        tryAirPlay: async function(videoElement) {
            if (!window.WebKitPlaybackTargetAvailabilityEvent) {
                return false;
            }
            
            try {
                // Enable AirPlay for video element
                videoElement.setAttribute('x-webkit-airplay', 'allow');
                
                // Show AirPlay picker if available
                if (videoElement.webkitShowPlaybackTargetPicker) {
                    videoElement.webkitShowPlaybackTargetPicker();
                    return true;
                }
                
                return false;
            } catch (error) {
                console.log('AirPlay failed:', error);
                return false;
            }
        },

        tryAndroidShare: async function(videoSrc, videoTitle) {
            if (!isCapacitor) {
                // If in iframe, send message to parent (Android app)
                try {
                    window.parent.postMessage({
                        type: 'CAST_REQUEST',
                        videoUrl: videoSrc,
                        title: videoTitle
                    }, '*');
                    console.log('📺 Cast request sent to Android app');
                    return true;
                } catch (error) {
                    console.log('Failed to communicate with Android app:', error);
                }
            }
            
            if (navigator.share) {
                try {
                    await navigator.share({
                        title: `Watch: ${videoTitle}`,
                        text: 'Check out this video',
                        url: videoSrc
                    });
                    return true;
                } catch (error) {
                    console.log('Android share failed:', error);
                }
            }
            
            return false;
        },

        showCastInstructions: function(videoSrc) {
            const modal = document.createElement('div');
            modal.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0, 0, 0, 0.9);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10000;
                padding: 20px;
            `;
            
            modal.innerHTML = `
                <div style="
                    background: white;
                    border-radius: 12px;
                    padding: 24px;
                    max-width: 400px;
                    text-align: center;
                    color: black;
                ">
                    <div style="font-size: 48px; margin-bottom: 16px;">📺</div>
                    <h3 style="margin: 0 0 16px 0; color: #333;">Cast to TV</h3>
                    <p style="margin: 0 0 20px 0; color: #666; line-height: 1.5;">
                        To cast this video to your TV:
                    </p>
                    <div style="text-align: left; margin: 16px 0; color: #555;">
                        <p><strong>For Chromecast:</strong><br>
                        1. Make sure your TV and phone are on the same WiFi<br>
                        2. Open YouTube or Chrome browser<br>
                        3. Look for the cast icon</p>
                        
                        <p><strong>For Smart TVs:</strong><br>
                        1. Open your TV's screen mirroring<br>
                        2. Select your phone from the list<br>
                        3. Play the video</p>
                    </div>
                    <div style="margin-top: 20px;">
                        <button onclick="navigator.clipboard.writeText('${videoSrc}').then(() => alert('Video URL copied!')); this.closest('[style*=fixed]').remove()" 
                               style="background: #2196F3; color: white; border: none; padding: 12px 20px; border-radius: 6px; margin-right: 10px; cursor: pointer;">
                            Copy Video URL
                        </button>
                        <button onclick="this.closest('[style*=fixed]').remove()" 
                               style="background: #666; color: white; border: none; padding: 12px 20px; border-radius: 6px; cursor: pointer;">
                            Close
                        </button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(modal);
            
            // Auto-remove after 30 seconds
            setTimeout(() => {
                if (modal.parentNode) {
                    modal.remove();
                }
            }, 30000);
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
            
            // Cast button with enhanced functionality
            const castButton = document.createElement('button');
            castButton.innerHTML = '📺';
            castButton.title = 'Cast to TV';
            castButton.className = 'mobile-cast-button';
            castButton.style.cssText = `
                background: rgba(255, 255, 255, 0.1);
                border: 2px solid rgba(255, 255, 255, 0.3);
                border-radius: 8px;
                color: white;
                font-size: 20px;
                padding: 10px;
                cursor: pointer;
                margin-right: 16px;
                transition: all 0.3s ease;
                position: relative;
            `;
            
            // Add cast detection and functionality
            castButton.onclick = async () => {
                console.log('🍪 Cast button clicked');
                await window.MobileVideoOptimizer.handleCastRequest(videoElement);
            };
            
            // Update cast button appearance based on availability
            window.MobileVideoOptimizer.updateCastButtonState(castButton);
            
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
            
            // Create floating cast button (always visible during playback)
            const floatingCastButton = document.createElement('button');
            floatingCastButton.innerHTML = '📺';
            floatingCastButton.title = 'Cast to TV';
            floatingCastButton.className = 'floating-cast-button';
            floatingCastButton.style.cssText = `
                position: absolute;
                top: 20px;
                left: 20px;
                background: rgba(33, 150, 243, 0.9);
                border: 2px solid rgba(33, 150, 243, 1);
                border-radius: 50%;
                color: white;
                font-size: 20px;
                width: 56px;
                height: 56px;
                cursor: pointer;
                z-index: 1002;
                transition: all 0.3s ease;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
                display: flex;
                align-items: center;
                justify-content: center;
            `;
            
            floatingCastButton.onclick = async (e) => {
                e.stopPropagation();
                console.log('🍪 Floating cast button clicked');
                await window.MobileVideoOptimizer.handleCastRequest(videoElement);
                
                // Add visual feedback
                floatingCastButton.style.transform = 'scale(0.95)';
                setTimeout(() => {
                    floatingCastButton.style.transform = 'scale(1)';
                }, 150);
            };
            
            // Update floating cast button state
            window.MobileVideoOptimizer.updateCastButtonState(floatingCastButton);
            
            // Show/hide floating cast button based on video playback
            const updateFloatingCastVisibility = () => {
                if (videoElement.paused) {
                    floatingCastButton.style.opacity = '0.7';
                    floatingCastButton.style.transform = 'scale(0.9)';
                } else {
                    floatingCastButton.style.opacity = '1';
                    floatingCastButton.style.transform = 'scale(1)';
                }
            };
            
            videoElement.addEventListener('play', updateFloatingCastVisibility);
            videoElement.addEventListener('pause', updateFloatingCastVisibility);
            videoElement.addEventListener('ended', updateFloatingCastVisibility);
            
            // Listen for controls visibility changes
            window.addEventListener('mobileControlsVisibilityChange', (e) => {
                controlsContainer.style.opacity = e.detail.visible ? '1' : '0';
                exitButton.style.opacity = '1'; // Exit button always visible
                floatingCastButton.style.opacity = videoElement.paused ? '0.7' : '1'; // Cast button always visible
            });
            
            return { controlsContainer, exitButton, floatingCastButton };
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
                                
                                // Force create cast button directly
                                console.log('🎬 Creating cast button for video modal');
                                const castButton = document.createElement('button');
                                castButton.innerHTML = '📺';
                                castButton.className = 'force-cast-button';
                                castButton.style.cssText = `
                                    position: absolute;
                                    top: 80px;
                                    left: 20px;
                                    background: rgba(33, 150, 243, 0.9);
                                    border: 2px solid rgba(33, 150, 243, 1);
                                    border-radius: 50%;
                                    color: white;
                                    font-size: 20px;
                                    width: 56px;
                                    height: 56px;
                                    cursor: pointer;
                                    z-index: 9999;
                                    display: flex;
                                    align-items: center;
                                    justify-content: center;
                                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
                                    animation: castPulse 2s infinite;
                                `;
                                
                                castButton.onclick = async (e) => {
                                    e.stopPropagation();
                                    console.log('🔥 CAST BUTTON CLICKED!');
                                    
                                    const videoSrc = video.src || video.getAttribute('src');
                                    const videoTitle = video.closest('[class*="modal"]')?.querySelector('h1, h2, h3, [class*="title"]')?.textContent || 'Video';
                                    
                                    // Show cast device selector
                                    showCastDeviceSelector(videoSrc, videoTitle, video);
                                };
                                
                                // Add to video modal
                                videoModal.appendChild(castButton);
                                console.log('✅ Cast button added to video modal');
                                
                                // Create mobile video controls (optional backup)
                                try {
                                    const controls = window.MobileVideoOptimizer.createMobileVideoControls(
                                        video,
                                        () => {
                                            // Close function
                                            const closeBtn = videoModal.querySelector('button[class*="absolute"][class*="top"]');
                                            if (closeBtn) closeBtn.click();
                                        },
                                        () => console.log('Next video'),
                                        () => console.log('Previous video')
                                    );
                                    
                                    // Add floating cast button to video modal
                                    if (controls && controls.floatingCastButton) {
                                        videoModal.appendChild(controls.floatingCastButton);
                                        console.log('✅ Additional cast button from controls added');
                                    }
                                } catch (error) {
                                    console.log('⚠️ Mobile controls creation failed:', error);
                                }
                                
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
    
    // Cast device selector and functionality
    function showCastDeviceSelector(videoSrc, videoTitle, videoElement) {
        console.log('🎯 Showing cast device selector for:', videoTitle);
        
        // Create overlay
        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            background: rgba(0,0,0,0.8);
            z-index: 10001;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-family: Arial, sans-serif;
        `;
        
        const dialog = document.createElement('div');
        dialog.style.cssText = `
            background: #333;
            padding: 20px;
            border-radius: 10px;
            max-width: 300px;
            width: 90%;
            text-align: center;
        `;
        
        // Initialize Google Cast if available
        if (window.chrome && chrome.cast) {
            initializeCast(dialog, videoSrc, videoTitle, overlay);
        } else if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
            // Fallback: Screen sharing
            initializeScreenShare(dialog, videoSrc, videoTitle, overlay, videoElement);
        } else {
            // Fallback: Device selector
            showGenericCastOptions(dialog, videoSrc, videoTitle, overlay);
        }
        
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);
        
        // Close on overlay click
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                document.body.removeChild(overlay);
            }
        });
    }
    
    // Google Cast initialization
    function initializeCast(dialog, videoSrc, videoTitle, overlay) {
        dialog.innerHTML = `
            <h3>🎬 Cast to TV</h3>
            <p>Searching for devices...</p>
            <div id="cast-devices"></div>
            <button onclick="this.parentElement.parentElement.remove()" style="
                background: #666;
                color: white;
                border: none;
                padding: 10px 20px;
                border-radius: 5px;
                margin-top: 15px;
                cursor: pointer;
            ">Cancel</button>
        `;
        
        const devicesContainer = dialog.querySelector('#cast-devices');
        
        try {
            // Initialize Cast API
            const initializationOptions = {
                'receiverApplicationId': chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
                'autoJoinPolicy': chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED
            };
            
            chrome.cast.initialize(initializationOptions, 
                () => {
                    console.log('✅ Cast API initialized');
                    searchForDevices(devicesContainer, videoSrc, videoTitle, overlay);
                },
                (error) => {
                    console.log('❌ Cast API initialization failed:', error);
                    showFallbackOptions(dialog, videoSrc, videoTitle, overlay);
                }
            );
        } catch (error) {
            console.log('❌ Cast API error:', error);
            showFallbackOptions(dialog, videoSrc, videoTitle, overlay);
        }
    }
    
    // Search for cast devices
    function searchForDevices(container, videoSrc, videoTitle, overlay) {
        const requestSessionRequest = new chrome.cast.SessionRequest(
            chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID
        );
        
        chrome.cast.requestSession(requestSessionRequest, 
            (session) => {
                console.log('✅ Cast session created:', session);
                startCasting(session, videoSrc, videoTitle, overlay);
            },
            (error) => {
                console.log('❌ Cast session failed:', error);
                if (error.code === 'cancel') {
                    container.innerHTML = '<p>Cast cancelled</p>';
                } else {
                    container.innerHTML = `
                        <p>No cast devices found</p>
                        <p style="font-size: 12px; color: #999; margin-top: 10px;">
                            Make sure your Chromecast or smart TV is on the same WiFi network
                        </p>
                    `;
                }
            }
        );
    }
    
    // Start casting media
    function startCasting(session, videoSrc, videoTitle, overlay) {
        const mediaInfo = new chrome.cast.media.MediaInfo(videoSrc, 'video/mp4');
        mediaInfo.metadata = new chrome.cast.media.GenericMediaMetadata();
        mediaInfo.metadata.title = videoTitle;
        
        const request = new chrome.cast.media.LoadRequest(mediaInfo);
        
        session.loadMedia(request, 
            (media) => {
                console.log('✅ Media loaded successfully:', media);
                document.body.removeChild(overlay);
                showCastingControls(session, media, videoTitle);
            },
            (error) => {
                console.log('❌ Media load failed:', error);
                alert('Failed to cast video: ' + error.description);
            }
        );
    }
    
    // Screen share fallback
    function initializeScreenShare(dialog, videoSrc, videoTitle, overlay, videoElement) {
        dialog.innerHTML = `
            <h3>📺 Share to TV</h3>
            <div style="margin: 15px 0;">
                <button onclick="shareScreen()" style="
                    background: #4285f4;
                    color: white;
                    border: none;
                    padding: 12px 20px;
                    border-radius: 5px;
                    cursor: pointer;
                    margin: 5px;
                    width: 100%;
                ">📱 Mirror Screen to TV</button>
                
                <button onclick="copyVideoUrl('${videoSrc}')" style="
                    background: #34a853;
                    color: white;
                    border: none;
                    padding: 12px 20px;
                    border-radius: 5px;
                    cursor: pointer;
                    margin: 5px;
                    width: 100%;
                ">📋 Copy Video Link</button>
            </div>
            <button onclick="this.parentElement.parentElement.remove()" style="
                background: #666;
                color: white;
                border: none;
                padding: 10px 20px;
                border-radius: 5px;
                margin-top: 10px;
                cursor: pointer;
            ">Cancel</button>
        `;
        
        // Add functions to window for button access
        window.shareScreen = async () => {
            try {
                const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
                alert('Screen sharing started! Your phone screen will appear on the selected display.');
                document.body.removeChild(overlay);
            } catch (error) {
                alert('Screen sharing not available: ' + error.message);
            }
        };
        
        window.copyVideoUrl = (url) => {
            navigator.clipboard.writeText(url).then(() => {
                alert('Video URL copied! Open this link on your TV browser or casting app.');
                document.body.removeChild(overlay);
            });
        };
    }
    
    // Generic cast options
    function showGenericCastOptions(dialog, videoSrc, videoTitle, overlay) {
        dialog.innerHTML = `
            <h3>📺 Cast Video</h3>
            <div style="margin: 15px 0;">
                <button onclick="copyVideoUrl('${videoSrc}')" style="
                    background: #4285f4;
                    color: white;
                    border: none;
                    padding: 12px 20px;
                    border-radius: 5px;
                    cursor: pointer;
                    margin: 5px;
                    width: 100%;
                ">📋 Copy Video Link</button>
                
                <button onclick="openInNewTab('${videoSrc}')" style="
                    background: #34a853;
                    color: white;
                    border: none;
                    padding: 12px 20px;
                    border-radius: 5px;
                    cursor: pointer;
                    margin: 5px;
                    width: 100%;
                ">🔗 Open in New Tab</button>
            </div>
            <p style="font-size: 12px; color: #ccc; margin-top: 10px;">
                Copy the link and paste it into your TV's browser or casting app
            </p>
            <button onclick="this.parentElement.parentElement.remove()" style="
                background: #666;
                color: white;
                border: none;
                padding: 10px 20px;
                border-radius: 5px;
                margin-top: 15px;
                cursor: pointer;
            ">Cancel</button>
        `;
        
        window.copyVideoUrl = (url) => {
            navigator.clipboard.writeText(url).then(() => {
                alert('Video URL copied to clipboard!');
                document.body.removeChild(overlay);
            }).catch(() => {
                // Fallback for older browsers
                const textArea = document.createElement('textarea');
                textArea.value = url;
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
                alert('Video URL copied to clipboard!');
            });
            document.body.removeChild(overlay);
        };
        
        window.openInNewTab = (url) => {
            window.open(url, '_blank');
            document.body.removeChild(overlay);
        };
    }
    
    // Fallback options when Cast API fails
    function showFallbackOptions(dialog, videoSrc, videoTitle, overlay) {
        showGenericCastOptions(dialog, videoSrc, videoTitle, overlay);
    }
    
    // Casting controls overlay
    function showCastingControls(session, media, videoTitle) {
        const controlsOverlay = document.createElement('div');
        controlsOverlay.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: rgba(0,0,0,0.8);
            color: white;
            padding: 15px;
            border-radius: 10px;
            z-index: 10000;
            min-width: 200px;
            font-family: Arial, sans-serif;
        `;
        
        controlsOverlay.innerHTML = `
            <div style="display: flex; align-items: center; margin-bottom: 10px;">
                <span style="font-size: 20px; margin-right: 10px;">📺</span>
                <div>
                    <div style="font-weight: bold; font-size: 14px;">Casting</div>
                    <div style="font-size: 12px; color: #ccc;">${videoTitle}</div>
                </div>
            </div>
            <div style="display: flex; gap: 10px;">
                <button onclick="togglePlayPause()" style="
                    background: #4285f4;
                    color: white;
                    border: none;
                    padding: 8px 12px;
                    border-radius: 5px;
                    cursor: pointer;
                    font-size: 16px;
                ">⏯️</button>
                <button onclick="stopCasting()" style="
                    background: #ea4335;
                    color: white;
                    border: none;
                    padding: 8px 12px;
                    border-radius: 5px;
                    cursor: pointer;
                ">Stop</button>
            </div>
        `;
        
        document.body.appendChild(controlsOverlay);
        
        // Control functions
        window.togglePlayPause = () => {
            if (media.playerState === chrome.cast.media.PlayerState.PLAYING) {
                media.pause(new chrome.cast.media.PauseRequest(), () => {}, () => {});
            } else {
                media.play(new chrome.cast.media.PlayRequest(), () => {}, () => {});
            }
        };
        
        window.stopCasting = () => {
            session.stop(() => {
                document.body.removeChild(controlsOverlay);
            }, () => {});
        };
        
        // Auto-remove after 10 seconds if not interacted with
        setTimeout(() => {
            if (document.body.contains(controlsOverlay)) {
                controlsOverlay.style.opacity = '0.5';
            }
        }, 10000);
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
            /* Cast button animation */
            @keyframes castPulse {
                0%, 100% { 
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5), 
                                0 0 0 0 rgba(33, 150, 243, 0.4);
                }
                50% { 
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5), 
                                0 0 0 8px rgba(33, 150, 243, 0.1);
                }
            }
            
            .force-cast-button:hover {
                transform: scale(1.1);
                background: rgba(33, 150, 243, 1) !important;
            }
            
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
            
            /* Cast button styles */
            .mobile-cast-button:hover {
                background: rgba(33, 150, 243, 1) !important;
                transform: scale(1.05);
            }
            
            .floating-cast-button {
                animation: castPulse 2s infinite;
            }
            
            @keyframes castPulse {
                0%, 100% { 
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3), 
                                0 0 0 0 rgba(33, 150, 243, 0.4);
                }
                50% { 
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3), 
                                0 0 0 8px rgba(33, 150, 243, 0.1);
                }
            }
            
            /* Cast button positioning for different orientations */
            @media (orientation: portrait) {
                .floating-cast-button {
                    top: 70px !important;
                    left: 20px !important;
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
                
                /* Cast button positioning in landscape */
                .floating-cast-button {
                    top: 20px !important;
                    left: 20px !important;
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
    
    // Load Cast API
    function loadCastAPI() {
        // Define callback FIRST to avoid race conditions and add guards
        window.__onGCastApiAvailable = (isAvailable) => {
            try {
                if (!isAvailable) {
                    console.log('❌ Google Cast API not available');
                    return;
                }
                const ensureInit = (attempt = 0) => {
                    const hasCast = typeof window !== 'undefined' && !!window.cast && !!(window.chrome && window.chrome.cast);
                    if (!hasCast) {
                        if (attempt < 20) {
                            setTimeout(() => ensureInit(attempt + 1), 250);
                        } else {
                            console.log('⚠️ Cast globals still missing after retries');
                        }
                        return;
                    }
                    console.log('✅ Google Cast API available');
                    try {
                        window.cast.framework.CastContext.getInstance().setOptions({
                            receiverApplicationId: window.chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
                            autoJoinPolicy: window.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED
                        });
                    } catch (err) {
                        console.log('⚠️ CastContext init failed:', err);
                    }
                };
                ensureInit();
            } catch (e) {
                console.log('⚠️ __onGCastApiAvailable error:', e);
            }
        };

        // Load Google Cast API
        const script = document.createElement('script');
        script.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
        script.onload = () => {
            console.log('📺 Google Cast API loaded');
        };
        script.onerror = () => {
            console.log('⚠️ Failed to load Google Cast API');
        };
        document.head.appendChild(script);
    }

    // Force add cast buttons to existing video containers
    function addCastButtonsToExistingVideos() {
        const ENABLE_BACKUP_RED_CAST_BUTTON = false; // disable red backup cast button
        if (!ENABLE_BACKUP_RED_CAST_BUTTON) {
            return; // Do not inject any backup cast button in UI
        }
        console.log('🔍 Looking for existing video containers to add cast buttons');
        
        // Look for video modals/containers
        const videoContainers = document.querySelectorAll('video');
        
        videoContainers.forEach((video, index) => {
            const videoModal = video.closest('[class*="fixed"]');
            if (videoModal) {
                // Check if cast button already exists
                if (!videoModal.querySelector('.force-cast-button, .floating-cast-button, .force-cast-button-backup')) {
                    console.log('🎬 Adding backup cast button to video container', index);
                    
                    const castButton = document.createElement('button');
                    castButton.innerHTML = '📺';
                    castButton.className = 'force-cast-button-backup';
                    castButton.style.cssText = `
                        position: absolute;
                        top: 80px;
                        left: 20px;
                        background: rgba(255, 0, 0, 0.9);
                        border: 2px solid rgba(255, 0, 0, 1);
                        border-radius: 50%;
                        color: white;
                        font-size: 20px;
                        width: 56px;
                        height: 56px;
                        cursor: pointer;
                        z-index: 9999;
                        display: flex !important;
                        align-items: center;
                        justify-content: center;
                        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
                    `;
                    
                    castButton.onclick = (e) => {
                        e.stopPropagation();
                        console.log('🔥 BACKUP CAST BUTTON CLICKED!');
                        
                        const video = videoModal.querySelector('video');
                        const videoSrc = video?.src || video?.getAttribute('src');
                        const videoTitle = videoModal.querySelector('h1, h2, h3, [class*="title"]')?.textContent || 'Video';
                        
                        if (videoSrc && video) {
                            showCastDeviceSelector(videoSrc, videoTitle, video);
                        } else {
                            console.error('Could not find video source for casting');
                        }
                    };
                    
                    videoModal.appendChild(castButton);
                    console.log('✅ Red backup cast button added');
                }
            }
        });
    }

    // Initialize mobile video optimizations
    function initializeMobileVideo() {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                addMobileStyles();
                patchVideoPlayerComponent();
                setupFullscreenHandling();
                loadCastAPI(); // Load cast support
                
                // Add backup cast buttons after a delay
                setTimeout(addCastButtonsToExistingVideos, 2000);
                setTimeout(addCastButtonsToExistingVideos, 5000);
                
                console.log('✅ Mobile video optimizations initialized');
            });
        } else {
            addMobileStyles();
            patchVideoPlayerComponent();
            setupFullscreenHandling();
            loadCastAPI(); // Load cast support
            
            // Add backup cast buttons after a delay
            setTimeout(addCastButtonsToExistingVideos, 2000);
            setTimeout(addCastButtonsToExistingVideos, 5000);
            
            console.log('✅ Mobile video optimizations initialized');
        }
    }
    
    // Start initialization
    initializeMobileVideo();
    

    
    console.log('🎬 Mobile Video Optimizer loaded successfully');
})();