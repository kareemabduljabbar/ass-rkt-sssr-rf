import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, LogOut, Search, User } from 'lucide-react';
import { API_MODE, errorMessage } from '@/api/http';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';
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

function UserMenu() {
  const { user, loading, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [user?.id]);

  const close = () => setOpen(false);

  const handleLogout = async () => {
    try {
      await logout();
      setOpen(false);
      notify('success', 'Вы вышли из учётной записи.');
      navigate('/catalog');
    } catch (error) {
      notify('error', errorMessage(error));
    }
  };

  if (loading) {
    return (
      <span className="user-area user-area--loading" aria-hidden="true">
        <span className="skeleton skeleton--user" />
      </span>
    );
  }

  if (!user) {
    return (
      <div className="user-area">
        <Link to="/login" className="user-area__link">
          Войти
        </Link>
        <span className="user-area__sep" aria-hidden="true">
          /
        </span>
        <Link to="/register" className="user-area__link">
          Регистрация
        </Link>
      </div>
    );
  }

  const isStaff = user.role === 'editor' || user.role === 'admin';

  return (
    <div className="user-menu" ref={containerRef}>
      <button
        ref={buttonRef}
        type="button"
        className="user-menu__button"
        aria-expanded={open}
        aria-controls="user-menu-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <User size={16} aria-hidden="true" />
        <span className="user-menu__name" title={user.display_name}>
          {user.display_name}
        </span>
        <span className="user-menu__role">{user.role_name}</span>
        <ChevronDown size={14} aria-hidden="true" className={open ? 'is-open' : undefined} />
      </button>
      {open ? (
        <div className="user-menu__panel" id="user-menu-panel">
          <p className="user-menu__meta">
            <span className="eyebrow">Учётная запись</span>
            <strong>{user.display_name}</strong>
            <span>
              {user.login} · {user.role_name}
            </span>
          </p>
          <ul className="user-menu__list">
            <li>
              <Link to="/account" onClick={close}>
                Личный кабинет
              </Link>
            </li>
            <li>
              <Link to="/collections" onClick={close}>
                Мои подборки
              </Link>
            </li>
            <li>
              <Link to="/favorites" onClick={close}>
                Избранное
              </Link>
            </li>
            {isStaff ? (
              <li>
                <Link to="/service" onClick={close}>
                  Служебный раздел
                </Link>
              </li>
            ) : null}
          </ul>
          <button type="button" className="user-menu__logout" onClick={() => void handleLogout()}>
            <LogOut size={16} aria-hidden="true" />
            Выйти
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="utility-bar">
        <div className="container utility-bar__inner">
          <div className="utility-bar__meta">
            <span className="utility-bar__system">АСС «РКТ СССР и РФ»</span>
            <span className="utility-bar__version">Версия 1.0</span>
            {API_MODE === 'mock' ? (
              <span className="demo-badge" title="Локальный демонстрационный API, данные из seed-набора">
                Демонстрационный режим
              </span>
            ) : null}
          </div>
          <UserMenu />
        </div>
      </div>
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
