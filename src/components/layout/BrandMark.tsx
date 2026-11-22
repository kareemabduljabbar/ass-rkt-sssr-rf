
export function BrandMark({ size = 56 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="64" height="64" rx="10" fill="#142B40" />
      <circle cx="32" cy="32" r="22.5" fill="none" stroke="#B49354" strokeWidth="1.4" />
      <ellipse
        cx="32"
        cy="32"
        rx="27"
        ry="10.5"
        fill="none"
        stroke="#B49354"
        strokeWidth="1"
        opacity="0.6"
        transform="rotate(-24 32 32)"
      />
      <path
        d="M32 13 C36.3 18.2 38.3 23.6 38.3 29.4 L38.3 37.5 L25.7 37.5 L25.7 29.4 C25.7 23.6 27.7 18.2 32 13 Z"
        fill="#F4F2EB"
      />
      <path d="M32 13 C34.3 15.8 35.8 18.5 36.7 21 L27.3 21 C28.2 18.5 29.7 15.8 32 13 Z" fill="#B49354" />
      <circle cx="32" cy="26.5" r="2.9" fill="#142B40" />
      <path d="M25.7 31.5 L20.5 39.8 L25.7 37.9 Z" fill="#B49354" />
      <path d="M38.3 31.5 L43.5 39.8 L38.3 37.9 Z" fill="#B49354" />
      <path d="M29 37.5 L32 45.5 L35 37.5 Z" fill="#B49354" />
    </svg>
  );
}