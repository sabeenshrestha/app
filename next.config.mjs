/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { 
    serverActions: { allowedOrigins: ["*"] },
    optimizePackageImports: ['react-icons'], // Optimize react-icons imports
  },
  output: 'standalone', // Enable standalone output for Docker
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.amazonaws.com' },
      { protocol: 'https', hostname: '**' }
    ]
  },
  // Optimize compilation
  swcMinify: true,
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  // Reduce bundle size
  webpack: (config, { dev, isServer }) => {
    if (!dev && !isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        // Optimize sharp for client builds
        sharp$: false,
      }
    }
    return config
  }
}
export default nextConfig
