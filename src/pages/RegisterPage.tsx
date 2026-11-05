import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, UserPlus } from 'lucide-react';
import { API_MODE, ApiError, errorMessage } from '@/api/http';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { loginHref, safeNextPath } from '@/lib/navigation';
import { validateRegistration, type RegisterFormValues } from '@/lib/validation';
import { AuthShell } from '@/components/auth/AuthShell';
import { InlineNotice } from '@/components/ui/StateViews';

const EMPTY_VALUES: RegisterFormValues = {
  login: '',
  email: '',
  display_name: '',
  password: '',
  password_confirm: '',
};

export function RegisterPage() {
  useDocumentTitle('Регистрация');
  const { user, loading, register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawNext = safeNextPath(searchParams.get('next'));
  const next = rawNext === '/register' || rawNext === '/login' ? '/account' : rawNext;

  const [values, setValues] = useState<RegisterFormValues>(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user && !loading) {
    return <Navigate to={next} replace />;
  }

  const setField = (field: keyof RegisterFormValues, value: string) => {
    setValues((previous) => ({ ...previous, [field]: value }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateRegistration(values);
    setFieldErrors(errors);
    setGeneralError('');
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    try {
      const created = await register({
        login: values.login.trim(),
        email: values.email.trim(),
        display_name: values.display_name.trim(),
        password: values.password,
      });
      notify('success', `Учётная запись создана. Вы вошли как ${created.display_name}.`);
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

  const errorProps = (field: keyof RegisterFormValues) => {
    const id = `register-${field}`;
    return {
      id,
      'aria-invalid': fieldErrors[field] ? (true as const) : undefined,
      'aria-describedby': fieldErrors[field] ? `${id}-error` : undefined,
    };
  };

  return (
    <AuthShell
      eyebrow="Учётная запись"
      title="Регистрация"
      lead="Создайте учётную запись, чтобы собирать личные подборки изделий и вести список избранного. Логин и email должны быть уникальными."
      extra={
        <div className="auth-notes">
          <p className="auth-notes__title">Что даёт учётная запись</p>
          <ul className="check-list">
            <li>
              <Check size={15} aria-hidden="true" />
              личные подборки до 50 изделий с признаком публичности;
            </li>
            <li>
              <Check size={15} aria-hidden="true" />
              быстрый список избранных изделий;
            </li>
            <li>
              <Check size={15} aria-hidden="true" />
              роль «Пользователь» назначается автоматически; права редактора и администратора
              выдаёт администратор.
            </li>
          </ul>
          {API_MODE === 'mock' ? (
            <p className="field__hint">
              Демонстрационный API хранит новые учётные записи в памяти до перезапуска сервера.
            </p>
          ) : null}
        </div>
      }
    >
      <form className="form-stack" onSubmit={(event) => void submit(event)} noValidate>
        <h2 className="form-title">Данные учётной записи</h2>
        {generalError ? (
          <InlineNotice tone="error" title="Не удалось создать учётную запись">
            <p>{generalError}</p>
          </InlineNotice>
        ) : null}

        <div className="field">
          <label className="field__label" htmlFor="register-login">
            Логин <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            {...errorProps('login')}
            name="login"
            className="input"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={values.login}
            onChange={(event) => setField('login', event.target.value)}
            required
          />
          {fieldErrors.login ? (
            <p className="field__error" id="register-login-error" role="alert">
              {fieldErrors.login}
            </p>
          ) : (
            <p className="field__hint">
              3–64 символа: латинские строчные буквы, цифры и подчёркивание.
            </p>
          )}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="register-email">
            Email <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            {...errorProps('email')}
            name="email"
            className="input"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={(event) => setField('email', event.target.value)}
            required
          />
          {fieldErrors.email ? (
            <p className="field__error" id="register-email-error" role="alert">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="register-display_name">
            Отображаемое имя <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            {...errorProps('display_name')}
            name="display_name"
            className="input"
            type="text"
            autoComplete="name"
            value={values.display_name}
            onChange={(event) => setField('display_name', event.target.value)}
            required
            maxLength={120}
          />
          {fieldErrors.display_name ? (
            <p className="field__error" id="register-display_name-error" role="alert">
              {fieldErrors.display_name}
            </p>
          ) : (
            <p className="field__hint">Имя, которое будет показано в шапке сайта.</p>
          )}
        </div>

        <div className="form-row">
          <div className="field">
            <label className="field__label" htmlFor="register-password">
              Пароль <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              {...errorProps('password')}
              name="password"
              className="input"
              type="password"
              autoComplete="new-password"
              value={values.password}
              onChange={(event) => setField('password', event.target.value)}
              required
            />
            {fieldErrors.password ? (
              <p className="field__error" id="register-password-error" role="alert">
                {fieldErrors.password}
              </p>
            ) : (
              <p className="field__hint">Не менее 8 символов.</p>
            )}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="register-password_confirm">
              Повтор пароля <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              {...errorProps('password_confirm')}
              name="password_confirm"
              className="input"
              type="password"
              autoComplete="new-password"
              value={values.password_confirm}
              onChange={(event) => setField('password_confirm', event.target.value)}
              required
            />
            {fieldErrors.password_confirm ? (
              <p className="field__error" id="register-password_confirm-error" role="alert">
                {fieldErrors.password_confirm}
              </p>
            ) : null}
          </div>
        </div>

        <p className="field__hint">
          Поля со знаком <span aria-hidden="true">*</span> обязательны. Пароль хранится только в виде
          необратимого хеша на сервере.
        </p>

        <button type="submit" className="btn btn--primary btn--wide" disabled={busy}>
          <UserPlus size={17} aria-hidden="true" />
          {busy ? 'Создание учётной записи…' : 'Зарегистрироваться'}
        </button>

        <p className="form-alt">
          Уже есть учётная запись?{' '}
          <Link to={loginHref(next)} className="text-link">
            Войти
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
