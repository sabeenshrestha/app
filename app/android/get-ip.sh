#!/bin/bash

# Get the local IP address for development
echo "🌐 Finding your local IP address for mobile development..."
echo ""

# Try different methods to get the IP
if command -v ifconfig &> /dev/null; then
    echo "Available network interfaces:"
    echo "================================"
    
    # Get WiFi IP (most common)
    WIFI_IP=$(ifconfig en0 | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}')
    if [ ! -z "$WIFI_IP" ]; then
        echo "📶 WiFi (en0): $WIFI_IP"
    fi
    
    # Get Ethernet IP
    ETH_IP=$(ifconfig en1 | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' 2>/dev/null)
    if [ ! -z "$ETH_IP" ]; then
        echo "🔌 Ethernet (en1): $ETH_IP"
    fi
    
    # Show all active interfaces
    echo ""
    echo "All active network interfaces:"
    ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print "   "$2}'
    
elif command -v ip &> /dev/null; then
    # Linux systems
    echo "📶 Active IP addresses:"
    ip addr show | grep "inet " | grep -v 127.0.0.1 | awk '{print "   "$2}' | cut -d'/' -f1
else
    echo "❌ Unable to determine IP address automatically"
fi

echo ""
echo "🔧 To use with your mobile app:"
echo "1. Choose one of the IP addresses above"
echo "2. Edit capacitor.config.ts and update the server.url:"
echo "   server: {"
echo "     url: 'http://YOUR_IP_ADDRESS:3000'"
echo "   }"
echo "3. Make sure your main app is running: npm run dev"
echo "4. Run: npm run dev"
echo ""