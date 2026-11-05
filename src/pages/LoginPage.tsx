import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { API_MODE, ApiError, errorMessage } from '@/api/http';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { registerHref, safeNextPath } from '@/lib/navigation';
import { validateLogin } from '@/lib/validation';
import { AuthShell } from '@/components/auth/AuthShell';
import { InlineNotice } from '@/components/ui/StateViews';

const DEMO_ACCOUNTS = [
  { role: 'Пользователь', login: 'user_smirnov', description: 'личные подборки и избранное' },
  { role: 'Редактор', login: 'editor', description: 'ведение карточек и журнал изменений' },
  { role: 'Администратор', login: 'admin', description: 'полный доступ и служебные разделы' },
];

export function LoginPage() {
  useDocumentTitle('Вход');
  const { user, loading, login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawNext = safeNextPath(searchParams.get('next'));
  const next = rawNext === '/login' || rawNext === '/register' ? '/account' : rawNext;

  const [loginValue, setLoginValue] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user && !loading) {
    return <Navigate to={next} replace />;
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateLogin({ login: loginValue, password });
    setFieldErrors(errors);
    setGeneralError('');
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    try {
      const loggedIn = await login({ login: loginValue.trim(), password });
      notify('success', `Вы вошли как ${loggedIn.display_name}.`);
      navigate(next, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fields) setFieldErrors(error.fields);
        setGeneralError(error.message);
      } else {
        setGeneralError(errorMessage(error));
      }
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = (demoLogin: string) => {
    setLoginValue(demoLogin);
    setPassword('demo12345');
    setFieldErrors({});
    setGeneralError('');
  };

  return (
    <AuthShell
      eyebrow="Учётная запись"
      title="Вход"
      lead="Войдите, чтобы работать с личными подборками и избранным. Редакторы и администраторы получают дополнительные действия в служебном разделе."
      extra={
        <>
          {API_MODE === 'mock' ? (
            <section className="demo-accounts" aria-label="Демонстрационные учётные записи">
              <h2 className="demo-accounts__title">Демонстрационные учётные записи</h2>
              <p className="demo-accounts__text">
                Для локального демонстрационного API пароль у всех учётных записей:{' '}
                <code>demo12345</code>.
              </p>
              <ul className="demo-accounts__list">
                {DEMO_ACCOUNTS.map((account) => (
                  <li key={account.login}>
                    <button
                      type="button"
                      className="demo-account"
                      onClick={() => fillDemo(account.login)}
                    >
                      <span className="demo-account__role">{account.role}</span>
                      <span className="demo-account__login mono">{account.login}</span>
                      <span className="demo-account__desc">{account.description}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      }
    >
      <form className="form-stack" onSubmit={(event) => void submit(event)} noValidate>
        <h2 className="form-title">Параметры входа</h2>
        {generalError ? (
          <InlineNotice tone="error" title="Не удалось войти">
            <p>{generalError}</p>
          </InlineNotice>
        ) : null}

        <div className="field">
          <label className="field__label" htmlFor="login-login">
            Логин <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id="login-login"
            name="login"
            className="input"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={loginValue}
            onChange={(event) => setLoginValue(event.target.value)}
            required
            aria-invalid={fieldErrors.login ? true : undefined}
            aria-describedby={fieldErrors.login ? 'login-login-error' : undefined}
          />
          {fieldErrors.login ? (
            <p className="field__error" id="login-login-error" role="alert">
              {fieldErrors.login}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="login-password">
            Пароль <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id="login-password"
            name="password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
          />
          {fieldErrors.password ? (
            <p className="field__error" id="login-password-error" role="alert">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <p className="field__hint">
          Поля со знаком <span aria-hidden="true">*</span> обязательны. После пяти неудачных попыток
          входа учётная запись блокируется на 15 минут.
        </p>

        <button type="submit" className="btn btn--primary btn--wide" disabled={busy}>
          <LogIn size={17} aria-hidden="true" />
          {busy ? 'Выполняется вход…' : 'Войти'}
        </button>

        <p className="form-alt">
          Нет учётной записи?{' '}
          <Link to={registerHref(next)} className="text-link">
            Зарегистрироваться
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
