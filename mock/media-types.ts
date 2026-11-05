
import type { MediaImage } from '../src/api/types';

export interface MediaProductEntry {
  cover: MediaImage | null;
  gallery: MediaImage[];
}

export interface MediaData {
  meta?: {
    schema?: string;
    generated_at?: string;
    note?: string;
    attribution?: string;
    local_root?: string;
  };

  products: Record<string, MediaProductEntry>;

  persons: Record<string, MediaImage>;

  organizations: Record<string, MediaImage>;

  equipmentClasses: Record<string, MediaImage>;

  events: Record<string, MediaImage>;

  site: Record<string, MediaImage>;
}

export const EMPTY_MEDIA: MediaData = {
  products: {},
  persons: {},
  organizations: {},
  equipmentClasses: {},
  events: {},
  site: {},
};
