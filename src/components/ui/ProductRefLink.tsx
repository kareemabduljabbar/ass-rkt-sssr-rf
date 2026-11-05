import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ProductRef } from '@/api/types';


export function ProductRefLink({
  product,
  className,
  children,
  linkState,
}: {
  product: ProductRef;
  className?: string;
  children?: ReactNode;
  linkState?: unknown;
}) {
  if (!product.is_public) {
    return (
      <span className={`product-ref product-ref--unpublished ${className ?? ''}`.trim()}>
        {children ?? product.name}
        <span className="product-ref__status">не опубликовано</span>
      </span>
    );
  }
  return (
    <Link
      to={`/catalog/${product.id}`}
      className={`product-ref ${className ?? ''}`.trim()}
      state={linkState}
    >
      {children ?? product.name}
    </Link>
  );
}
