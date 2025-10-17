import './globals.css'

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
      <body className="bg-gray-50 min-h-screen">{children}</body>
    </html>
  )
}
