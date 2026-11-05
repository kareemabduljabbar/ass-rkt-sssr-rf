import { Link } from 'react-router-dom';
import { loginHref, registerHref } from '@/lib/navigation';
import { Modal } from './Modal';

interface AuthPromptModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;

  next?: string;
}

export function AuthPromptModal({
  open,
  onClose,
  title = 'Войдите, чтобы продолжить',
  description = 'Это действие доступно зарегистрированным пользователям. Войдите в учётную запись или зарегистрируйтесь.',
  next,
}: AuthPromptModalProps) {
  return (
    <Modal
      open={open}
      title={title}
      description={description}
      onClose={onClose}
      size="md"
      footer={
        <>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Отмена
          </button>
          <Link className="btn btn--secondary" to={registerHref(next)} onClick={onClose}>
            Зарегистрироваться
          </Link>
          <Link className="btn btn--primary" to={loginHref(next)} onClick={onClose}>
            Войти
          </Link>
        </>
      }
    />
  );
}
