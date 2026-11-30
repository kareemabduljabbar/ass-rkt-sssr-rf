
export function BrandMark({ size = 56 }: { size?: number }) {
  return (
    <img
      className="brand-mark"
      src="/favicon.svg"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
    />
  );
}