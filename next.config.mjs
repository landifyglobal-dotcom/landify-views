/** Domain công khai của bucket R2 (custom domain hoặc pub-xxx.r2.dev) — cho phép next/image tải ảnh */
function r2RemotePatterns() {
  const raw = (process.env.R2_PUBLIC_URL || '').trim();
  if (!raw) return [];
  try {
    const u = new URL(raw);
    return [{ protocol: u.protocol.replace(':', ''), hostname: u.hostname, pathname: '/**' }];
  } catch {
    return [];
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@mapbox/mapbox-gl-draw'],
  images: {
    remotePatterns: r2RemotePatterns(),
  },
};

export default nextConfig;
