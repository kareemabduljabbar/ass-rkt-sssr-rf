import { NavLink } from 'react-router-dom';
import { useAuth } from '@/state/AuthContext';
import { useCompare } from '@/state/CompareContext';
import { UserMenu } from './UserMenu';

const NAV_ITEMS = [
  { to: '/catalog', label: 'Каталог' },
  { to: '/timeline', label: 'Хронология' },
  { to: '/references', label: 'Справочники' },
  { to: '/collections', label: 'Подборки' },
  { to: '/compare', label: 'Сравнение' },
];

export function SiteNav() {
  const { user } = useAuth();
  const { count: compareCount } = useCompare();
  const isStaff = user?.role === 'editor' || user?.role === 'admin';

  return (
    <nav className="site-nav" aria-label="Основная навигация">
      <div className="container site-nav__inner">
        <ul className="site-nav__list">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) => `site-nav__link${isActive ? ' is-active' : ''}`}
              >
                <span>{item.label}</span>
                {item.to === '/compare' ? (
                  <span className={`site-nav__count${compareCount === 0 ? ' is-empty' : ''}`}>
                    {compareCount}
                    <span className="visually-hidden"> — отмечено для сравнения</span>
                  </span>
                ) : null}
              </NavLink>
            </li>
          ))}
        </ul>
        {isStaff ? (
          <NavLink
            to="/service"
            className={({ isActive }) => `site-nav__service${isActive ? ' is-active' : ''}`}
          >
            Служебный раздел
          </NavLink>
        ) : null}
        <div className="site-nav__aside">
          <UserMenu />
        </div>
      </div>
    </nav>
  );
}
