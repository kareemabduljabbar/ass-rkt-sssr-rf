export const LOGIN_PATTERN = /^[a-z0-9_]{3,64}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface RegisterFormValues {
  login: string;
  email: string;
  display_name: string;
  password: string;
  password_confirm: string;
}

export function validateRegistration(values: RegisterFormValues): Record<string, string> {
  const fields: Record<string, string> = {};
  const login = values.login.trim();
  if (!login) fields.login = 'Укажите логин.';
  else if (!LOGIN_PATTERN.test(login)) {
    fields.login = 'Логин: от 3 до 64 символов, только латинские строчные буквы, цифры и подчёркивание.';
  }
  const email = values.email.trim();
  if (!email) fields.email = 'Укажите адрес электронной почты.';
  else if (!EMAIL_PATTERN.test(email)) fields.email = 'Укажите корректный адрес электронной почты.';
  const displayName = values.display_name.trim();
  if (!displayName) fields.display_name = 'Укажите отображаемое имя.';
  else if (displayName.length > 120) fields.display_name = 'Отображаемое имя не должно превышать 120 символов.';
  if (values.password.length < 8) fields.password = 'Пароль должен содержать не менее 8 символов.';
  else if (values.password.length > 128) fields.password = 'Пароль не должен превышать 128 символов.';
  if (!values.password_confirm) fields.password_confirm = 'Повторите пароль.';
  else if (values.password !== values.password_confirm) fields.password_confirm = 'Пароли не совпадают.';
  return fields;
}

export function validateLogin(values: { login: string; password: string }): Record<string, string> {
  const fields: Record<string, string> = {};
  if (!values.login.trim()) fields.login = 'Введите логин.';
  if (!values.password) fields.password = 'Введите пароль.';
  return fields;
}

export function validatePasswordChange(values: {
  current_password: string;
  new_password: string;
  new_password_confirm: string;
}): Record<string, string> {
  const fields: Record<string, string> = {};
  if (!values.current_password) fields.current_password = 'Введите текущий пароль.';
  if (values.new_password.length < 8) fields.new_password = 'Новый пароль должен содержать не менее 8 символов.';
  else if (values.new_password.length > 128) fields.new_password = 'Новый пароль не должен превышать 128 символов.';
  if (!values.new_password_confirm) fields.new_password_confirm = 'Повторите новый пароль.';
  else if (values.new_password !== values.new_password_confirm) fields.new_password_confirm = 'Пароли не совпадают.';
  return fields;
}

export interface CollectionFormValues {
  title: string;
  description: string;
  is_public: boolean;
}

export function validateCollection(values: CollectionFormValues): Record<string, string> {
  const fields: Record<string, string> = {};
  const title = values.title.trim();
  if (!title) fields.title = 'Укажите название подборки.';
  else if (title.length > 120) fields.title = 'Название подборки не должно превышать 120 символов.';
  if (values.description.trim().length > 1000) fields.description = 'Описание не должно превышать 1000 символов.';
  return fields;
}
