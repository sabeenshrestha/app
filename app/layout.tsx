import './globals.css'
import Script from 'next/script'

export const metadata = {
  title: 'Photo & Video Gallery',
  description: 'A modern photo and video gallery application',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="bg-gray-50 min-h-screen">
        {children}
        
        {/* Mobile Video Optimization Script */}
        <Script
          src="/mobile-video-optimizer.js"
          strategy="afterInteractive"
        />
      </body>
    </html>
  )
}
