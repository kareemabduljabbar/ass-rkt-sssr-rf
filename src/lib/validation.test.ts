import { describe, expect, it } from 'vitest';
import {
  validateCollection,
  validateLogin,
  validatePasswordChange,
  validateRegistration,
} from './validation';

describe('Валидация форм', () => {
  it('проверяет регистрацию по правилам логина, email и пароля', () => {
    const valid = validateRegistration({
      login: 'ivan_01',
      email: 'ivan@example.com',
      display_name: 'Иван',
      password: 'password123',
      password_confirm: 'password123',
    });
    expect(valid).toEqual({});

    const invalid = validateRegistration({
      login: 'Иван',
      email: 'not-an-email',
      display_name: '',
      password: '123',
      password_confirm: '456',
    });
    expect(Object.keys(invalid).sort()).toEqual([
      'display_name',
      'email',
      'login',
      'password',
      'password_confirm',
    ]);
  });

  it('проверяет вход и смену пароля', () => {
    expect(validateLogin({ login: '', password: '' })).toEqual({
      login: 'Введите логин.',
      password: 'Введите пароль.',
    });
    expect(validateLogin({ login: 'user', password: 'secret' })).toEqual({});
    expect(
      validatePasswordChange({
        current_password: '',
        new_password: 'short',
        new_password_confirm: 'other',
      }),
    ).toEqual({
      current_password: 'Введите текущий пароль.',
      new_password: 'Новый пароль должен содержать не менее 8 символов.',
      new_password_confirm: 'Пароли не совпадают.',
    });
  });

  it('проверяет форму подборки', () => {
    expect(validateCollection({ title: '  ', description: 'x'.repeat(1001), is_public: false })).toEqual({
      title: 'Укажите название подборки.',
      description: 'Описание не должно превышать 1000 символов.',
    });
    expect(validateCollection({ title: 'Носители', description: '', is_public: true })).toEqual({});
  });
});
