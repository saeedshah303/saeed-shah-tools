import React from 'react';

export function BrandLogo({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="ss-brand-grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="55%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#ss-brand-grad)" />
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="12"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="1.5"
      />
      <text
        x="32"
        y="35"
        textAnchor="middle"
        dominantBaseline="middle"
        fill="#FFFFFF"
        fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        fontWeight="800"
        fontSize="26"
        letterSpacing="-1.2"
      >
        SS
      </text>
    </svg>
  );
}
