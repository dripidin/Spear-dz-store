import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {(phase: string) => import('next').NextConfig} */
export default function nextConfig(phase) {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER;
  return {
    distDir: isDev ? ".next-dev" : ".next",
    outputFileTracingRoot: __dirname,
    ...(isDev ? {} : { output: "standalone" }),
    compress: true,
    experimental: {
      optimizePackageImports: ["lucide-react", "recharts", "date-fns", "@tanstack/react-table"],
    },
    images: {
      unoptimized: false,
      formats: ["image/avif", "image/webp"],
      minimumCacheTTL: 2592000,
      deviceSizes: [390, 640, 750, 828, 1080, 1200],
      remotePatterns: [{ protocol: "https", hostname: "tpngekdhrgfbgtsemtzu.supabase.co" }],
    },
    trailingSlash: true,
    typescript: {
      ignoreBuildErrors: true,
    },
    async headers() {
      const agentLinkHeader = [
        '</llms.txt>; rel="llms-txt"; type="text/plain"',
        '</>; rel="alternate"; type="text/markdown"',
        '</.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"',
      ].join(", ");

      return [
        {
          source: "/",
          headers: [
            { key: "Link", value: agentLinkHeader },
            { key: "Content-Signal", value: "search=yes, ai-input=yes, ai-train=no" },
          ],
        },
        {
          source: "/shop/:path*",
          headers: [{ key: "Link", value: agentLinkHeader }],
        },
      ];
    },
    async redirects() {
      return [
        {
          source: "/pack1",
          destination: "/p/pack_hightech_5in1/",
          statusCode: 301,
        },
        {
          source: "/pack1/",
          destination: "/p/pack_hightech_5in1/",
          statusCode: 301,
        },
        {
          source: "/pack2",
          destination: "/p/pack_sound_4in1/",
          statusCode: 301,
        },
        {
          source: "/pack2/",
          destination: "/p/pack_sound_4in1/",
          statusCode: 301,
        },
        {
          source: "/pack3",
          destination: "/p/speaker_mic_bs232/",
          statusCode: 301,
        },
        {
          source: "/pack3/",
          destination: "/p/speaker_mic_bs232/",
          statusCode: 301,
        },
        {
          source: "/pack-2",
          destination: "/p/pack_sound_4in1/",
          statusCode: 301,
        },
        {
          source: "/pack-2/",
          destination: "/p/pack_sound_4in1/",
          statusCode: 301,
        },
        {
          source: "/pack-3",
          destination: "/p/speaker_mic_bs232/",
          statusCode: 301,
        },
        {
          source: "/pack-3/",
          destination: "/p/speaker_mic_bs232/",
          statusCode: 301,
        },
        {
          source: "/speaker",
          destination: "/p/speaker_mic_bs232/",
          statusCode: 301,
        },
        {
          source: "/speaker/",
          destination: "/p/speaker_mic_bs232/",
          statusCode: 301,
        },
        {
          source: "/admin.html",
          destination: "/dashboard/ecommerce/",
          permanent: false,
        },
        {
          source: "/admin",
          destination: "/dashboard/ecommerce/",
          permanent: false,
        },
        {
          source: "/confirm-desk/delivery",
          destination: "/confirm-desk/logistics/",
          permanent: false,
        },
        {
          source: "/confirm-desk/delivery/",
          destination: "/confirm-desk/logistics/",
          permanent: false,
        },
      ];
    },
  };
}
