import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { BrandMark } from './BrandMark';

function HeaderSearch() {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (location.pathname === '/catalog') {
      setQuery(new URLSearchParams(location.search).get('q') ?? '');
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = new URLSearchParams(location.pathname === '/catalog' ? location.search : '');
    const value = query.trim();
    if (value) next.set('q', value);
    else next.delete('q');
    next.delete('page');
    const search = next.toString();
    navigate({ pathname: '/catalog', search: search ? `?${search}` : '' });
  };

  return (
    <form className="header-search" role="search" onSubmit={onSubmit}>
      <label htmlFor="header-search-input" className="header-search__label">
        Поиск по каталогу
      </label>
      <div className="header-search__field">
        <Search size={18} aria-hidden="true" className="header-search__icon" />
        <input
          ref={inputRef}
          id="header-search-input"
          name="q"
          type="search"
          className="header-search__input"
          placeholder="Наименование, индекс, синоним"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoComplete="off"
          enterKeyHint="search"
        />
        <kbd className="header-search__hint" aria-hidden="true">
          /
        </kbd>
        <button type="submit" className="header-search__submit" aria-label="Найти">
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container masthead">
        <Link to="/catalog" className="brand">
          <BrandMark />
          <span className="brand__text">
            <span className="brand__eyebrow">АСС · Автоматизированная справочная система</span>
            <span className="brand__title">РКТ СССР и РФ</span>
            <span className="brand__subtitle">Ракетно-космическая техника СССР и Российской Федерации</span>
          </span>
        </Link>
        <HeaderSearch />
      </div>
    </header>
  );
}
