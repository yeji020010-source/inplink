import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    const scriptSources = ["'self'", "'unsafe-inline'", "https://www.googletagmanager.com", "https://connect.facebook.net"];
    if (process.env.NODE_ENV === "development") scriptSources.push("'unsafe-eval'");
    const csp = [
      "default-src 'self'",
      "script-src " + scriptSources.join(" "),
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "font-src 'self' data: https://cdn.jsdelivr.net",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https:",
      "frame-src https://www.instagram.com https://www.youtube.com https://www.tiktok.com",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "form-action 'self'",
    ].join("; ");
    return [{ source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: csp },
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ] }];
  },
  experimental: { authInterrupts: true },
  cacheComponents: true,
  partialPrefetching: true,
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
