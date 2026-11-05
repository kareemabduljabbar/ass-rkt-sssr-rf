import { useEffect } from 'react';

export const SITE_TITLE = 'АСС «РКТ СССР и РФ»';


export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} — ${SITE_TITLE}` : SITE_TITLE;
  }, [title]);
}
