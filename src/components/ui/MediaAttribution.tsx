import { useState } from 'react';
import { Info } from 'lucide-react';
import type { MediaImage } from '@/api/types';
import { safeAttributionUrl } from '@/lib/media';


export function MediaAttribution({ image }: { image: MediaImage | null | undefined }) {
  const [open, setOpen] = useState(false);
  if (!image) return null;

  const sourceUrl = safeAttributionUrl(image.source_url);
  const licenseUrl = safeAttributionUrl(image.license_url);

  return (
    <span
      className="attribution"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className="attribution__trigger"
        aria-label={`Автор, источник и лицензия фотографии: ${image.caption ?? 'без подписи'}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        <Info size={14} aria-hidden="true" />
      </button>
      {open ? (
        <span className="attribution__panel" role="tooltip">
          <span>Автор: {image.author}</span>
          <span>
            Источник:{' '}
            {sourceUrl ? (
              <a href={sourceUrl} target="_blank" rel="noopener noreferrer">
                {image.source}
                <span className="visually-hidden"> (откроется в новой вкладке)</span>
              </a>
            ) : (
              image.source
            )}
          </span>
          <span>
            Лицензия:{' '}
            {licenseUrl ? (
              <a href={licenseUrl} target="_blank" rel="noopener noreferrer">
                {image.license}
                <span className="visually-hidden"> (откроется в новой вкладке)</span>
              </a>
            ) : (
              image.license
            )}
          </span>
        </span>
      ) : null}
    </span>
  );
}