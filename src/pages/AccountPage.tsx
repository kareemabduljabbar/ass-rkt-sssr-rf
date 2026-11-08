import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, UserRound } from 'lucide-react';
import { ApiError, errorMessage } from '@/api/http';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatDate } from '@/lib/format';
import { validatePasswordChange } from '@/lib/validation';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { InlineNotice, LoadingState } from '@/components/ui/StateViews';
import { LoginRequired } from '@/components/ui/LoginRequired';

const EMPTY_PASSWORDS = {
  current_password: '',
  new_password: '',
  new_password_confirm: '',
};

export function AccountPage() {
  useDocumentTitle('Личный кабинет');
  const { user, loading, logout, changePassword } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; title: string; message: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  if (loading) {
    return (
      <div className="page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Личный кабинет' }]} />
          <LoadingState label="Загрузка учётной записи…" rows={3} />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Личный кабинет' }]} />
          <h1 className="page-title">Личный кабинет</h1>
          <LoginRequired
            description="Личный кабинет доступен после входа. Здесь можно посмотреть сведения об учётной записи и сменить пароль."
            next="/account"
          />
        </div>
      </div>
    );
  }

  const changePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validatePasswordChange(passwords);
    setFieldErrors(errors);
    setNotice(null);
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    try {
      await changePassword({
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      });
      setPasswords(EMPTY_PASSWORDS);
      setNotice({
        tone: 'success',
        title: 'Пароль изменён',
        message: 'Новый пароль сохранён. Используйте его при следующем входе.',
      });
      notify('success', 'Пароль изменён.');
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fields) setFieldErrors(error.fields);
        setNotice({ tone: 'error', title: 'Не удалось сменить пароль', message: error.message });
      } else {
        setNotice({
          tone: 'error',
          title: 'Не удалось сменить пароль',
          message: errorMessage(error),
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      notify('success', 'Вы вышли из учётной записи.');
      navigate('/catalog');
    } catch (error) {
      notify('error', errorMessage(error));
    }
  };

  const isStaff = user.role === 'editor' || user.role === 'admin';
  const createdAt = user.created_at ? formatDate(user.created_at.slice(0, 10)) : 'нет данных';

  return (
    <div className="page account-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Личный кабинет' }]} />
        <header className="page-head">
          <div className="page-head__main">
            <p className="eyebrow">Учётная запись</p>
            <h1 className="page-title">{user.display_name}</h1>
            <p className="page-lead">
              Вы вошли как <span className="mono">{user.login}</span>. Роль: {user.role_name}.
            </p>
          </div>
        </header>

        <div className="account-layout">
          <div className="account-main">
            <section className="card product-section" aria-labelledby="account-profile-title">
              <div className="section-head">
                <span className="section-head__icon" aria-hidden="true">
                  <UserRound size={17} />
                </span>
                <h2 className="section-head__title" id="account-profile-title">
                  Профиль
                </h2>
              </div>
              <dl className="meta-grid">
                <div className="meta-grid__item">
                  <dt>Логин</dt>
                  <dd className="mono">{user.login}</dd>
                </div>
                <div className="meta-grid__item">
                  <dt>Email</dt>
                  <dd>{user.email}</dd>
                </div>
                <div className="meta-grid__item">
                  <dt>Отображаемое имя</dt>
                  <dd>{user.display_name}</dd>
                </div>
                <div className="meta-grid__item">
                  <dt>Роль</dt>
                  <dd>{user.role_name}</dd>
                </div>
                <div className="meta-grid__item">
                  <dt>Статус</dt>
                  <dd>{user.is_active ? 'Активна' : 'Отключена'}</dd>
                </div>
                <div className="meta-grid__item">
                  <dt>Дата создания</dt>
                  <dd>{createdAt}</dd>
                </div>
              </dl>
              <div className="button-row account-logout-row">
                <button type="button" className="btn btn--secondary" onClick={() => void handleLogout()}>
                  <LogOut size={16} aria-hidden="true" />
                  Выйти из учётной записи
                </button>
              </div>
            </section>

            <section className="card product-section" aria-labelledby="account-password-title">
              <div className="section-head">
                <span className="section-head__icon" aria-hidden="true">
                  <KeyRound size={17} />
                </span>
                <h2 className="section-head__title" id="account-password-title">
                  Смена пароля
                </h2>
              </div>
              {notice ? (
                <InlineNotice tone={notice.tone} title={notice.title}>
                  <p>{notice.message}</p>
                </InlineNotice>
              ) : null}
              <form className="form-stack" onSubmit={(event) => void changePasswordSubmit(event)} noValidate>
                <div className="field">
                  <label className="field__label" htmlFor="account-current-password">
                    Текущий пароль <span className="required-mark" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="account-current-password"
                    className="input"
                    type="password"
                    autoComplete="current-password"
                    value={passwords.current_password}
                    onChange={(event) =>
                      setPasswords((previous) => ({ ...previous, current_password: event.target.value }))
                    }
                    required
                    aria-invalid={fieldErrors.current_password ? true : undefined}
                    aria-describedby={
                      fieldErrors.current_password ? 'account-current-password-error' : undefined
                    }
                  />
                  {fieldErrors.current_password ? (
                    <p className="field__error" id="account-current-password-error" role="alert">
                      {fieldErrors.current_password}
                    </p>
                  ) : null}
                </div>
                <div className="form-row">
                  <div className="field">
                    <label className="field__label" htmlFor="account-new-password">
                      Новый пароль <span className="required-mark" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="account-new-password"
                      className="input"
                      type="password"
                      autoComplete="new-password"
                      value={passwords.new_password}
                      onChange={(event) =>
                        setPasswords((previous) => ({ ...previous, new_password: event.target.value }))
                      }
                      required
                      aria-invalid={fieldErrors.new_password ? true : undefined}
                      aria-describedby={fieldErrors.new_password ? 'account-new-password-error' : undefined}
                    />
                    {fieldErrors.new_password ? (
                      <p className="field__error" id="account-new-password-error" role="alert">
                        {fieldErrors.new_password}
                      </p>
                    ) : (
                      <p className="field__hint">Не менее 8 символов.</p>
                    )}
                  </div>
                  <div className="field">
                    <label className="field__label" htmlFor="account-new-password-confirm">
                      Повтор нового пароля <span className="required-mark" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="account-new-password-confirm"
                      className="input"
                      type="password"
                      autoComplete="new-password"
                      value={passwords.new_password_confirm}
                      onChange={(event) =>
                        setPasswords((previous) => ({
                          ...previous,
                          new_password_confirm: event.target.value,
                        }))
                      }
                      required
                      aria-invalid={fieldErrors.new_password_confirm ? true : undefined}
                      aria-describedby={
                        fieldErrors.new_password_confirm
                          ? 'account-new-password-confirm-error'
                          : undefined
                      }
                    />
                    {fieldErrors.new_password_confirm ? (
                      <p className="field__error" id="account-new-password-confirm-error" role="alert">
                        {fieldErrors.new_password_confirm}
                      </p>
                    ) : null}
                  </div>
                </div>
                <p className="field__hint">
                  Поля со знаком <span aria-hidden="true">*</span> обязательны. После смены пароля
                  используйте новый пароль при следующем входе.
                </p>
                <div className="button-row">
                  <button type="submit" className="btn btn--primary" disabled={busy}>
                    {busy ? 'Сохранение…' : 'Сменить пароль'}
                  </button>
                </div>
              </form>
            </section>
          </div>

          <aside className="account-aside">
            <section className="card aside-card" aria-labelledby="account-links-title">
              <h2 className="aside-title" id="account-links-title">
                Быстрые переходы
              </h2>
              <ul className="aside-links">
                <li>
                  <Link to="/collections" className="text-link">
                    Мои подборки
                  </Link>
                </li>
                <li>
                  <Link to="/favorites" className="text-link">
                    Избранное
                  </Link>
                </li>
                <li>
                  <Link to="/catalog" className="text-link">
                    Каталог изделий
                  </Link>
                </li>
                {isStaff ? (
                  <li>
                    <Link to="/service" className="text-link">
                      Служебный раздел
                    </Link>
                  </li>
                ) : null}
              </ul>
              <p className="field__hint">
                Подборки и избранное доступны только владельцу учётной записи.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
