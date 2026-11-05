import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export const MAX_COMPARE = 5;
const STORAGE_KEY = 'assrkt.compare.v1';

export interface CompareEntry {
  id: number;
  name: string;
}

export type AddCompareResult = 'added' | 'exists' | 'limit';
export type ToggleCompareResult = AddCompareResult | 'removed';

interface CompareContextValue {
  items: CompareEntry[];
  count: number;
  has: (id: number) => boolean;
  add: (entry: CompareEntry) => AddCompareResult;
  remove: (id: number) => void;
  toggle: (entry: CompareEntry) => ToggleCompareResult;
  clear: () => void;

  replace: (entries: Array<{ id: number; name?: string }>) => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

function readStoredEntries(): CompareEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<number>();
    const result: CompareEntry[] = [];
    for (const item of parsed) {
      if (typeof item !== 'object' || item === null) continue;
      const id = (item as { id?: unknown }).id;
      const name = (item as { name?: unknown }).name;
      if (typeof id !== 'number' || !Number.isInteger(id) || typeof name !== 'string') continue;
      if (seen.has(id)) continue;
      seen.add(id);
      result.push({ id, name });
      if (result.length >= MAX_COMPARE) break;
    }
    return result;
  } catch {
    return [];
  }
}

export function CompareProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CompareEntry[]>(readStoredEntries);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      return;
    }
  }, [items]);

  const has = useCallback((id: number) => items.some((item) => item.id === id), [items]);

  const add = useCallback(
    (entry: CompareEntry): AddCompareResult => {
      if (items.some((item) => item.id === entry.id)) return 'exists';
      if (items.length >= MAX_COMPARE) return 'limit';
      setItems([...items, { id: entry.id, name: entry.name }]);
      return 'added';
    },
    [items],
  );

  const remove = useCallback((id: number) => {
    setItems((previous) => previous.filter((item) => item.id !== id));
  }, []);

  const toggle = useCallback(
    (entry: CompareEntry): ToggleCompareResult => {
      if (items.some((item) => item.id === entry.id)) {
        setItems(items.filter((item) => item.id !== entry.id));
        return 'removed';
      }
      if (items.length >= MAX_COMPARE) return 'limit';
      setItems([...items, { id: entry.id, name: entry.name }]);
      return 'added';
    },
    [items],
  );

  const clear = useCallback(() => setItems([]), []);

  const replace = useCallback((entries: Array<{ id: number; name?: string }>) => {
    setItems((previous) => {
      const seen = new Set<number>();
      const next: CompareEntry[] = [];
      for (const entry of entries) {
        if (!Number.isInteger(entry.id) || seen.has(entry.id)) continue;
        seen.add(entry.id);
        const known = previous.find((item) => item.id === entry.id);
        next.push({
          id: entry.id,
          name: entry.name ?? known?.name ?? `Изделие №${entry.id}`,
        });
        if (next.length >= MAX_COMPARE) break;
      }
      return next;
    });
  }, []);

  const value = useMemo<CompareContextValue>(
    () => ({ items, count: items.length, has, add, remove, toggle, clear, replace }),
    [items, has, add, remove, toggle, clear, replace],
  );

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export function useCompare(): CompareContextValue {
  const context = useContext(CompareContext);
  if (!context) throw new Error('useCompare должен использоваться внутри CompareProvider');
  return context;
}
