import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, User } from 'lucide-react';
import { errorMessage } from '@/api/http';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';


export function UserMenu() {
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