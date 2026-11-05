import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { loginHref, registerHref } from '@/lib/navigation';
import { EmptyState } from './StateViews';

interface LoginRequiredProps {
  title?: string;
  description?: string;

  next?: string;
}

export function LoginRequired({
  title = 'Требуется вход',
  description = 'Раздел доступен зарегистрированным пользователям. Войдите в учётную запись или зарегистрируйтесь — после этого вы вернётесь на эту страницу.',
  next,
}: LoginRequiredProps) {
  return (
    <EmptyState
      title={title}
      description={description}
      icon={<Lock size={22} />}
      action={
        <div className="button-row">
          <Link className="btn btn--primary" to={loginHref(next)}>
            Войти
          </Link>
          <Link className="btn btn--secondary" to={registerHref(next)}>
            Зарегистрироваться
          </Link>
        </div>
      }
    />
  );
}
