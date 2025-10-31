import './globals.css'
import Script from 'next/script'
import LogoutButton from '../components/LogoutButton'

export const metadata = {
  title: 'Photo & Video Gallery',
  description: 'A modern photo and video gallery application',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-50 min-h-screen">
        <header className="w-full bg-white shadow-sm border-b border-gray-200 py-3 px-6 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900">Photo & Video Gallery</h1>
          <LogoutButton />
        {/* Client-side logout button */}
        </header>
        {children}
        {/* Google Cast API */}
        <Script
          src="https://www.gstatic.com/cast/sdk/libs/caf_v3/caf_sender.js"
          strategy="beforeInteractive"
        />
        {/* Mobile Video Optimization Script */}
        <Script
          src="/mobile-video-optimizer.js"
          strategy="afterInteractive"
        />
      </body>
    </html>
  )
}
