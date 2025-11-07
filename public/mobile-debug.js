console.log('🔥 STARTING MOBILE DEBUG...');

// Create debug overlay
const debugOverlay = document.createElement('div');
debugOverlay.innerHTML = `
    <h3>Mobile Video Debug</h3>
    <p>User Agent: ${navigator.userAgent}</p>
    <p>Is Mobile UA: ${/Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)}</p>
    <p>Has Capacitor: ${typeof window.Capacitor !== 'undefined'}</p>
    <p>Current URL: ${window.location.href}</p>
    <p>Screen Size: ${window.screen.width}x${window.screen.height}</p>
    <button onclick="this.parentElement.remove()">Close Debug</button>
`;

debugOverlay.style.cssText = `
    position: fixed;
    top: 50px;
    left: 10px;
    right: 10px;
    background: rgba(0, 0, 0, 0.9);
    color: white;
    padding: 20px;
    border-radius: 10px;
    z-index: 99999;
    font-family: monospace;
    font-size: 12px;
`;

document.body.appendChild(debugOverlay);

// Add a big cast button for any video
function addVisibleCastButton() {
    const videos = document.querySelectorAll('video');
    
    videos.forEach((video, index) => {
        const container = video.closest('div') || video.parentElement;
        
        if (container && !container.querySelector('.debug-cast-btn')) {
            const castBtn = document.createElement('div');
            castBtn.className = 'debug-cast-btn';
            castBtn.innerHTML = '📺 CAST TO TV';
            castBtn.style.cssText = `
                position: absolute;
                top: 20px;
                left: 20px;
                background: rgba(255, 0, 0, 1);
                color: white;
                padding: 15px 20px;
                border-radius: 10px;
                font-size: 16px;
                font-weight: bold;
                cursor: pointer;
                z-index: 99999;
                border: 3px solid yellow;
                box-shadow: 0 0 20px rgba(255, 0, 0, 0.8);
            `;
            
            castBtn.onclick = () => {
                alert(`Cast button clicked for video ${index + 1}!\nVideo source: ${video.src || 'No source'}`);
            };
            
            if (container.style.position !== 'absolute' && container.style.position !== 'relative') {
                container.style.position = 'relative';
            }
            
            container.appendChild(castBtn);
            console.log('✅ Debug cast button added to video', index);
        }
    });
}

// Run cast button creation
addVisibleCastButton();
setInterval(addVisibleCastButton, 1000);

console.log('✅ Mobile debug script loaded');