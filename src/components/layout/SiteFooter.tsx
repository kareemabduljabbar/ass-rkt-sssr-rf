import { Link } from 'react-router-dom';
import { useAuth } from '@/state/AuthContext';
import { BrandMark } from './BrandMark';

const SECTION_LINKS = [
  { to: '/catalog', label: 'Каталог' },
  { to: '/timeline', label: 'Хронология' },
  { to: '/references', label: 'Справочники' },
  { to: '/compare', label: 'Сравнение' },
  { to: '/collections', label: 'Подборки' },
];

export function SiteFooter() {
  const { user } = useAuth();
  const isStaff = user?.role === 'editor' || user?.role === 'admin';
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__grid">
          <div className="site-footer__brand">
            <BrandMark size={40} />
            <div>
              <p className="site-footer__title">АСС «РКТ СССР и РФ»</p>
              <p className="site-footer__desc">
                Автоматизированная справочная система «Ракетно-космическая техника СССР и Российской
                Федерации». Каталог, сравнение, хронология и справочники по опубликованным карточкам с
                указанием источников.
              </p>
            </div>
          </div>
          <nav className="site-footer__col" aria-label="Разделы сайта">
            <h2 className="site-footer__heading">Разделы</h2>
            <ul>
              {SECTION_LINKS.map((item) => (
                <li key={item.to}>
                  <Link to={item.to}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav className="site-footer__col" aria-label="Учётная запись и служебные разделы">
            <h2 className="site-footer__heading">Учётная запись</h2>
            <ul>
              {user ? (
                <>
                  <li>
                    <Link to="/account">Личный кабинет</Link>
                  </li>
                  <li>
                    <Link to="/favorites">Избранное</Link>
                  </li>
                  <li>
                    <Link to="/collections">Мои подборки</Link>
                  </li>
                  {isStaff ? (
                    <li>
                      <Link to="/service">Служебный раздел</Link>
                    </li>
                  ) : null}
                </>
              ) : (
                <>
                  <li>
                    <Link to="/login">Вход</Link>
                  </li>
                  <li>
                    <Link to="/register">Регистрация</Link>
                  </li>
                  <li>
                    <Link to="/collections">Подборки</Link>
                  </li>
                </>
              )}
            </ul>
            <p className="site-footer__note">
              Данные предоставляются только по опубликованным карточкам. Сведения без источника не
              публикуются.
            </p>
          </nav>
        </div>
        <div className="site-footer__bottom">
          <span>© {year} АСС «РКТ СССР и РФ» · Версия 1.0</span>
          <span>Учебный прототип · REST API v1 · Русский язык</span>
        </div>
      </div>
    </footer>
  );
}
