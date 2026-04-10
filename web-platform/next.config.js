/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['firebasestorage.googleapis.com', 'res.cloudinary.com'],
    unoptimized: false,
  },
  // Ensure proper routing on Netlify
  trailingSlash: false,
  // Enable static exports for better performance
  output: 'standalone',
}

module.exports = nextConfig
