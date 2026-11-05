
export function BrandMark({ size = 56 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 52 52"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1" y="1" width="50" height="50" fill="none" stroke="currentColor" strokeWidth="1.25" />
      <path d="M13 1v50M26 1v50M39 1v50M1 13h50M1 26h50M1 39h50" stroke="currentColor" strokeWidth="0.75" opacity="0.45" />
      <rect x="26" y="26" width="13" height="13" fill="var(--accent)" />
      <path d="M1 26h25M26 1v25" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}
