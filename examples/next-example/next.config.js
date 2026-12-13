/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The notes feature ships TypeScript source, as a workspace package does.
  transpilePackages: ['web-notes-feature'],
};

module.exports = nextConfig;

