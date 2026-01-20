/** @type {import('next').NextConfig} */
import path from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const nextConfig = {
  typescript: {
    // Don't ship type-broken code to production.
    // Keep local iteration fast if you still have WIP typing work.
    ignoreBuildErrors: process.env.NODE_ENV === "development",
  },
  images: {
    unoptimized: true,
  },
  turbopack: {
    // Prevent Next.js from inferring the wrong workspace root
    // when multiple lockfiles exist above this project directory.
    root: __dirname,
  },
}

export default nextConfig
