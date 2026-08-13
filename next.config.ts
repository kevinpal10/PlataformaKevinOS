import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    // Ancla la raíz a este proyecto: vive anidado bajo otro repo Next.js
    // ("Clase 3"), lo que confundía la detección automática del workspace.
    root: path.resolve(__dirname),
  },
  images: {
    remotePatterns: [
      // Portadas/avatares servidos desde el bucket público de Supabase Storage.
      { protocol: "https", hostname: "**.supabase.co", pathname: "/storage/v1/object/public/**" },
      { protocol: "http", hostname: "127.0.0.1", pathname: "/storage/v1/object/public/**" },
    ],
  },
};

export default nextConfig;
