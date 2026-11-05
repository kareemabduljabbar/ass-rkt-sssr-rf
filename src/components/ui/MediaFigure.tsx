import { useEffect, useState } from 'react';
import type { MediaImage } from '@/api/types';
import { isRenderableMedia, safeAttributionUrl, safeMediaUrl } from '@/lib/media';

export type MediaVariant =
  | 'hero'
  | 'cover'
  | 'gallery'
  | 'thumb'
  | 'portrait'
  | 'wide'
  | 'banner'
  | 'mini';

interface MediaPlaceholderProps {
  label?: string;
  compact?: boolean;
}


export function MediaPlaceholder({ label = 'Фотоматериал не предоставлен', compact = false }: MediaPlaceholderProps) {
  return (
    <div className={`media-placeholder${compact ? ' media-placeholder--compact' : ''}`}>
      <svg
        className="media-placeholder__art"
        viewBox="0 0 640 420"
        role="img"
        aria-label="Нейтральная иллюстрация-заглушка с орбитами и силуэтом ракеты"
      >
        <rect width="640" height="420" fill="currentColor" opacity="0.02" />
        <g stroke="currentColor" strokeWidth="1" opacity="0.18">
          {Array.from({ length: 9 }, (_, index) => (
            <line key={`v-${index}`} x1={40 + index * 70} y1="0" x2={40 + index * 70} y2="420" />
          ))}
          {Array.from({ length: 6 }, (_, index) => (
            <line key={`h-${index}`} x1="0" y1={35 + index * 70} x2="640" y2={35 + index * 70} />
          ))}
        </g>
        <circle cx="420" cy="176" r="122" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.32" />
        <circle cx="420" cy="176" r="82" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.22" strokeDasharray="3 7" />
        <ellipse cx="420" cy="176" rx="190" ry="62" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.26" transform="rotate(-24 420 176)" />
        <circle cx="525" cy="120" r="5" fill="currentColor" opacity="0.5" />
        <g fill="currentColor" opacity="0.72">
          <path d="M206 318 L206 152 Q206 118 232 96 L246 120 L246 318 Z" />
          <path d="M232 96 L232 58 L246 88 Z" />
          <path d="M186 318 L206 274 L206 318 Z" />
          <path d="M246 274 L266 318 L246 318 Z" />
          <path d="M214 162 L214 244" stroke="currentColor" strokeWidth="2" opacity="0.4" />
        </g>
        <g fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.35">
          <path d="M186 318 H266" />
          <path d="M160 336 H292" />
          <path d="M206 118 H246" />
        </g>
        <g fontFamily="IBM Plex Mono, monospace" fontSize="12" fill="currentColor" opacity="0.55">
          <text x="40" y="392">АСС · РКТ СССР И РФ</text>
          <text x="458" y="392">FIG. — / PLACEHOLDER</text>
        </g>
      </svg>
      {!compact ? (
        <div className="media-placeholder__copy">
          <span className="media-placeholder__eyebrow">Архивный формуляр</span>
          <span className="media-placeholder__label">{label}</span>
        </div>
      ) : null}
    </div>
  );
}

interface MediaFigureProps {
  image: MediaImage | null | undefined;
  variant?: MediaVariant;
  className?: string;

  showCaption?: boolean;

  priority?: boolean;
  sizes?: string;
  placeholderLabel?: string;
}


export function MediaFigure({
  image,
  variant = 'gallery',
  className,
  showCaption = true,
  priority = false,
  sizes,
  placeholderLabel,
}: MediaFigureProps) {
  const [failed, setFailed] = useState(false);
  const imageUrl = image?.url;

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const renderable = !failed && isRenderableMedia(image);
  const src = renderable ? safeMediaUrl(image?.url) : null;

  return (
    <figure className={`media-figure media-figure--${variant}${className ? ` ${className}` : ''}`}>
      {renderable && image && src ? (
        <div className="media-figure__frame">
          <img
            src={src}
            alt={image.alt}
            className="media-figure__img"
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            sizes={sizes}
            onError={() => setFailed(true)}
          />
        </div>
      ) : (
        <div className="media-figure__frame">
          <MediaPlaceholder
            label={placeholderLabel ?? image?.caption ?? 'Фотоматериал не предоставлен'}
            compact={variant === 'thumb' || variant === 'mini'}
          />
        </div>
      )}
      <figcaption className="media-credit">
        {renderable && image ? (
          <>
            {showCaption ? <span className="media-credit__caption">{image.caption}</span> : null}
            <span className="media-credit__meta">
              <span className="media-credit__author">Автор: {image.author}</span>
              <span className="media-credit__source">
                Источник:{' '}
                {safeAttributionUrl(image.source_url) ? (
                  <a
                    href={safeAttributionUrl(image.source_url) ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {image.source}
                    <span className="visually-hidden"> (откроется в новой вкладке)</span>
                  </a>
                ) : (
                  image.source
                )}
              </span>
              <span className="media-credit__license">
                Лицензия:{' '}
                {safeAttributionUrl(image.license_url) ? (
                  <a
                    href={safeAttributionUrl(image.license_url) ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {image.license}
                    <span className="visually-hidden"> (откроется в новой вкладке)</span>
                  </a>
                ) : (
                  image.license
                )}
              </span>
            </span>
          </>
        ) : (
          <>
            <span className="media-credit__caption">
              {placeholderLabel ?? 'Фотоматериал не предоставлен'}
            </span>
            <span className="media-credit__meta">
              Нейтральная иллюстрация-заглушка · собственный рисунок АСС
            </span>
          </>
        )}
      </figcaption>
    </figure>
  );
}
