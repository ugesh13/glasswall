import type { NextConfig } from "next";

/** The microphone is allowed on the pages /call and /call/check and nowhere else. */
const permissions = (microphone: "()" | "(self)") => ({ key: "Permissions-Policy", value: `camera=(), microphone=${microphone}, geolocation=(), payment=(), usb=()` });

const config: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        permissions("()"),
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      ],
    },
    { source: "/call", headers: [permissions("(self)")] },
    { source: "/call/check", headers: [permissions("(self)")] },
  ],
};
export default config;
