import { useId } from 'react';


export function BrandMark({ size = 56 }: { size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `brand-bg-${uid}`;
  const clipId = `brand-clip-${uid}`;
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24476a" />
          <stop offset="1" stopColor="#12283c" />
        </linearGradient>
        <clipPath id={clipId}>
          <rect width="64" height="64" rx="12" />
        </clipPath>
      </defs>
      <rect width="64" height="64" rx="12" fill={`url(#${bgId})`} />
      <ellipse
        cx="32"
        cy="30"
        rx="25"
        ry="10"
        fill="none"
        stroke="#a9c0d4"
        strokeWidth="1.6"
        opacity="0.5"
        transform="rotate(-18 32 30)"
      />
      <path
        d="M14 8 L15.53 11.9 L19.71 12.15 L16.47 14.8 L17.53 18.85 L14 16.6 L10.47 18.85 L11.53 14.8 L8.29 12.15 L12.47 11.9 Z"
        fill="#e8c15a"
      />
      <path d="M32 8 C37 14 39 20 39 27 L39 40 L25 40 L25 27 C25 20 27 14 32 8 Z" fill="#f7f4ec" />
      <path d="M32 8 C34.6 11 36.2 14 37.2 17 L26.8 17 C27.8 14 29.4 11 32 8 Z" fill="#d2393b" />
      <circle cx="32" cy="24" r="3.4" fill="#1f3b57" />
      <path d="M25 32 L18 42 L25 40 Z" fill="#d2393b" />
      <path d="M39 32 L46 42 L39 40 Z" fill="#d2393b" />
      <path d="M28 40 L32 50 L36 40 Z" fill="#e8a33d" />
      <g clipPath={`url(#${clipId})`}>
        <rect y="53" width="64" height="3.7" fill="#f7f4ec" />
        <rect y="56.7" width="64" height="3.7" fill="#4a7ab5" />
        <rect y="60.4" width="64" height="3.6" fill="#d2393b" />
      </g>
    </svg>
  );
}