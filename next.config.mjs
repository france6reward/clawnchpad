/** @type {import('next').NextConfig} */

// Debug: Check if NEXT_PUBLIC env vars are available at build time
console.log('=== BUILD ENV CHECK ===');
console.log('NEXT_PUBLIC_SOLANA_RPC_URL:', process.env.NEXT_PUBLIC_SOLANA_RPC_URL ? 'SET' : 'NOT SET');
console.log('NEXT_PUBLIC_SOCKET_URL:', process.env.NEXT_PUBLIC_SOCKET_URL ? 'SET' : 'NOT SET');
console.log('========================');

const nextConfig = {
  output: 'standalone',
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
    ],
  },
};

export default nextConfig;
