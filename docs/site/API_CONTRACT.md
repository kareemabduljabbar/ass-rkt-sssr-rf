# Контракт REST API АСС «РКТ СССР и РФ»

Версия API: `v1`; версия контракта — 1.1 (расширение изображениями). Базовый путь: `/api/v1`.
Формат обмена: JSON, кодировка UTF-8.
Машиночитаемая версия — [docs/api/openapi.yaml](../api/openapi.yaml). Типы клиента —
`src/api/types.ts`, реализация клиента — `src/api/http.ts`, `src/api/endpoints.ts`.
Демонстрационная реализация контракта — `mock/api.ts` (Node.js, только для разработки).

## 1. Общие положения

- Клиент не обращается к БД напрямую; все данные приходят через REST API.
- Аутентификация веб-клиента — сессионная cookie (атрибуты `HttpOnly`, в рабочем окружении
  `Secure`, `SameSite=Lax`). В демонстрационном API cookie называется `ass_session`.
  Дополнительно `POST /auth/token` возвращает токен для API-клиентов; его можно передавать
  заголовком `Authorization: Bearer <token>`.
- Веб-клиент отправляет `credentials: 'include'`. Для небезопасных методов (POST, PATCH, PUT,
  DELETE) при наличии cookie `csrftoken` добавляется заголовок `X-CSRFToken` — требование
  Django-сессии. Реальный backend обязан проверять CSRF-токен; mock его не требует.
- Даты — строки `ГГГГ-ММ-ДД`; годы в характеристиках — целые числа; числа — JSON number.
  Единицы измерения передаются отдельным полем `unit` (т, м, кг, кН, с, МПа, Вт, лет, чел.).
- Отсутствующее значение — `null`. Клиент отображает его как «нет данных».
- Изображения — расширение контракта 1.1: `cover`, `gallery`, `image` и объект `MediaImage`.
  В актуальной SQL-схеме полей/таблиц изображений нет; для реального backend нужна миграция
  (см. раздел 12 и [MEDIA.md](MEDIA.md)). Отсутствие изображения — `null`, а не пустой объект.
- Публичные данные — только опубликованные карточки (`is_published = true`) со статусом, не
  равным «отменена». Публичный каталог строится по `v_current_products`.
- Поля `is_public` у объектов-ссылок (`ProductRef`) означают доступность карточки публичному
  посетителю. При `false` публичный интерфейс показывает имя без ссылки и с пометкой
  «не опубликовано». Это защищает от переходов на недоступные страницы.
- Пагинация: параметры `page` (с 1) и `page_size` (по умолчанию 10 для каталога и справочников,
  20 для хронологии; максимум 100). Ответ списков:
  ```json
  { "items": [], "pagination": { "page": 1, "page_size": 10, "total": 16, "pages": 2 } }
  ```
  При `total = 0` поле `pages` равно 1. Номер страницы за пределами выдачи даёт пустой `items`;
  клиент автоматически переходит к последней доступной странице.
- Сортировка с отсутствующими значениями: пропуски всегда в конце независимо от направления.
- Идентификаторы в URL — целые положительные числа.

### Формат ошибок

```json
{
  "error": {
    "code": "validation_error",
    "message": "Проверьте правильность заполнения полей.",
    "fields": { "login": "Пользователь с таким логином уже существует." }
  }
}
```

| HTTP | `code` | Когда |
|---|---|---|
| 400 | `invalid_json`, `invalid_body`, `invalid_query`, `validation_error` | некорректный запрос, параметры или поля; `fields` — ошибки по полям |
| 401 | `unauthorized`, `invalid_credentials` | нет сессии/токена или неверный логин/пароль |
| 403 | `forbidden`, `account_disabled` | недостаточно прав; учётная запись отключена |
| 404 | `not_found` | запись отсутствует, не опубликована или недоступна |
| 405 | `method_not_allowed` | метод не поддерживается для ресурса |
| 409 | `duplicate_item` | изделие уже в подборке |
| 413 | `payload_too_large` | слишком большое тело запроса (mock) |
| 422 | `collection_full` | в подборке уже 50 изделий |
| 423 | `account_locked` | 5 неудачных попыток входа, блокировка на 15 минут |
| 500 | `internal_error` | внутренняя ошибка сервера |

Клиент также использует локальный код `network_error` (status = 0) при недоступности сети.
Сообщения `message` — на русском языке и пригодны для показа пользователю.

## 2. Роли и видимость

Прикладные роли: `guest` (гость/посетитель), `user` (пользователь), `editor` (редактор),
`admin` (администратор). Редактор наследует права пользователя, администратор — права
редактора. Проверка прав выполняется на сервере; клиент лишь скрывает недоступные элементы.

- `GET /products`, `/products/{id}`, `/compare`, `/events`, `/references/*` — публичные.
- `GET /products/{id}` для неопубликованной карточки возвращает 404 гостю и пользователю;
  редактор/администратор получает карточку с `is_published: false`.
- `GET/POST/PATCH/DELETE /collections*`, `/favorites*` — только аутентифицированный владелец.
  Чужая подборка недоступна (403).
- `GET /service/summary` — редактор и администратор. Для редактора `users_total` равно `null`.
- Создание/изменение/удаление сущностей, публикация, импорт, управление пользователями,
  архивация и отчёты — серверные операции (штатная панель Django Admin / отдельные
  административные эндпоинты). В публичном клиенте они представлены ссылками и ролевой
  навигацией.

## 3. Аутентификация и учётная запись

### `POST /auth/token` (синоним `POST /auth/login`)

Тело: `{ "login": "user_smirnov", "password": "…" }`.

- 200: `{ "token": "…", "user": User }`, устанавливается сессионная cookie.
- 400 `validation_error` — пустые поля.
- 401 `invalid_credentials` — неверный логин или пароль.
- 423 `account_locked` — после 5 неудачных попыток вход заблокирован на 15 минут.
- 403 `account_disabled` — учётная запись отключена администратором.

`User`: `id`, `login`, `email`, `display_name`, `role` (`guest|user|editor|admin`), `role_name`,
`is_active`, `created_at` (`ГГГГ-ММ-ДД` или `null`).

### `POST /auth/register`

Тело: `{ "login", "email", "display_name", "password" }`.

Правила: логин 3–64 символа, только `[a-z0-9_]`; логин и email уникальны (без учёта регистра);
email корректного вида; отображаемое имя 1–120 символов; пароль 8–128 символов. Роль всегда
назначается системой — `user` (роли выше выдаёт администратор).

- 201: `{ "token": "…", "user": User }`, устанавливается cookie.
- 400 `validation_error` с `fields` по полям.

### `GET /auth/me`

200: `{ "user": User | null }`. Для гостя — `user: null` (без ошибки 401).

### `POST /auth/logout`

Удаляет сессию, очищает cookie. 200: `{ "ok": true }`.

### `POST /auth/password`

Требует сессию. Тело: `{ "current_password", "new_password" }`. Пароль 8–128 символов.
200: `{ "ok": true }`. Ошибки: 400 `validation_error` с `fields.current_password` /
`fields.new_password`, 401.

## 4. Каталог изделий

### `GET /products`

Параметры запроса:

| Параметр | Тип | Описание |
|---|---|---|
| `q` | string | поиск по наименованию, всем альтернативным обозначениям (индексы разработчика/заказчика, синонимы, сокращения, английские названия); частичное совпадение без учёта регистра, `ё`/`е` нормализуются |
| `class` | string | код класса техники (`RN`, `KA`, `RB`, `ZHRD`, `PK`, `OS`); для родительского класса учитываются дочерние |
| `purpose` | string | назначение космического аппарата |
| `period_from`, `period_to` | integer | границы периода первых пусков (включительно) |
| `developer` | integer | id организации-разработчика |
| `propellant` | integer | id компонента топлива (носители и ЖРД) |
| `stages` | integer | число ступеней носителя |
| `mass_min`, `mass_max` | number | диапазон стартовой массы, т |
| `country`, `family` | integer | id страны / семейства |
| `status` | enum | `в разработке`, `эксплуатируется`, `снята с эксплуатации`, `отменена` (публично последние не выдаются) |
| `sort` | enum | `name`, `first_launch_year`, `launch_mass_t`, `payload_leo_t`, `length_m`, `stages_count` |
| `order` | enum | `asc` (по умолчанию) или `desc` |
| `page`, `page_size` | integer | пагинация |

200: `Paginated<ProductSummary>`.

`ProductSummary`:

```json
{
  "id": 1,
  "name": "Р-7",
  "class_code": "RN",
  "class_name": "Ракеты-носители",
  "family_name": "Р-7",
  "country_name": "СССР",
  "status": "снята с эксплуатации",
  "developer_name": "РКК «Энергия»",
  "manufacturer_name": "ЦНИИмаш",
  "indices": ["8К71"],
  "first_launch_year": 1957,
  "launch_mass_t": 267,
  "payload_leo_t": 1.3,
  "is_published": true,
  "cover": {
    "url": "/images/products/r7-launch.jpg",
    "alt": "Ракета-носитель «Союз-ФГ» стартует с космодрома Байконур",
    "caption": "Пуск ракеты-носителя «Союз-ФГ» семейства Р-7 с кораблём «Союз ТМА-9», 18 сентября 2006 года.",
    "source": "Wikimedia Commons",
    "source_url": "https://commons.wikimedia.org/wiki/File:Sojuz_TMA-9_into_flight.jpg",
    "author": "Bill Ingalls",
    "license": "Public domain"
  }
}
```

Невалидные значения параметров (не число, неверный enum, несогласованный диапазон) → 400
`invalid_query`.

### `GET /products/facets`

Возвращает варианты и границы отбора по всему опубликованному каталогу:

```json
{
  "classes": [{"code": "RN", "name": "Ракеты-носители", "parent_code": null, "count": 8}],
  "countries": [{"id": 1, "name": "СССР", "count": 7}],
  "families": [{"id": 1, "name": "Р-7", "class_code": "RN", "count": 2}],
  "developers": [{"id": 1, "name": "…", "short_name": "РКК «Энергия»", "count": 7}],
  "propellants": [{"id": 1, "name": "керосин", "count": 8}],
  "purposes": [{"value": "Орбитальная станция", "count": 1}],
  "statuses": [{"value": "эксплуатируется", "count": 8}],
  "stages": [{"value": 3, "count": 5}],
  "ranges": {
    "year_min": 1957, "year_max": 2014,
    "mass_min": 267, "mass_max": 2750,
    "stages_min": 2, "stages_max": 5
  }
}
```

Счётчики классов для родительского класса включают дочерние. Нулевые значения в список не
попадают (кроме корневых классов с ненулевым поддеревом).

### `GET /products/{id}`

200: `ProductCard` — полная карточка. Основные поля:

- `id`, `name`, `class {id, code, name}`, `family {id, name} | null`,
  `country {id, code, name}`, `status`;
- `developer`, `manufacturer` — `OrganizationRef | null`
  (`id, name, short_name, org_type`);
- `design_start_year`, `first_launch_year`, `service_start_year`, `service_end_year` — числа
  или `null`;
- `description`, `is_published`;
- `actualized_on` — дата последней проверки источников (максимум `verified_on`), `ГГГГ-ММ-ДД`
  или `null`;
- `aliases: [{alias, alias_type}]`;
- `characteristics: [{key, group, label, unit, value}]` — характеристики класса техники.
  Группы: «Ракета-носитель», «Космический аппарат», «Разгонный блок», «Жидкостный ракетный
  двигатель». Ключи, например: `launch_mass_t`, `length_m`, `diameter_m`, `stages_count`,
  `payload_leo_t`, `payload_geo_t`, `payload_sso_t`, `launcher_propellants`, `purpose`,
  `orbit_type`, `mass_dry_kg`, `mass_max_kg`, `crew_capacity`, `power_w`, `lifetime_years`,
  `propellant_mass_kg`, `thrust_kn`, `restarts`, `engine`, `thrust_vacuum_kn`, `thrust_sea_kn`,
  `isp_vacuum_s`, `isp_sea_s`, `chamber_pressure_mpa`, `engine_mass_kg`, `engine_propellants`.
  Отсутствующее значение — `value: null`, при этом сама характеристика остаётся в списке;
- `propellants: [{name, kind, formula, role}]`;
- `stages: StageDTO[]` — для носителей: `id, stage_no, stage_type, name, dry_mass_kg,
  propellant_mass_kg, engines: [{product_id, name, count, is_public}]`;
- `links: [{direction: "outgoing"|"incoming", relation_type, product: ProductRef, note}]`;
- `engines: [{product_id, name, count, stage_no, is_public}]`;
- `designers: [{person_id, full_name, role}]`;
- `launches: LaunchDTO[]` — пуски, где изделие выступает носителем или полезной нагрузкой:
  `id, launch_date, role, launcher, payload, payload_designation, site_name, result, orbit,
  is_manned, note` (`launcher`/`payload` — `ProductRef | null`, `result` — `успешный`,
  `частично успешный`, `аварийный`);
- `sources: [{source: SourceSummary, page_ref, verified_on, next_check_on}]`; `next_check_on`
  рассчитывается как `verified_on + 12 месяцев`;
- `launches_count`, `successful_launches_count`.

`ProductRef`: `{ id, name, class_code, class_name, cover, is_public }`; `cover` — `MediaImage | null`.

`ProductCard` дополнительно содержит `cover: MediaImage | null` (обложка) и `gallery: MediaImage[]`
(дополнительные изображения, без дублирования обложки). `DesignerRef` содержит
`image: MediaImage | null`. Поля изображений — расширение 1.1, см. раздел 12.

`SourceSummary`: `{ id, source_type_code, source_type_name, title, authors, publisher, year, url,
isbn, accessed_on, note }`.

Ошибки: 404 — карточка отсутствует или не опубликована и зритель не редактор/администратор.

### `GET /compare?ids=1,3,8`

От 2 до 5 уникальных идентификаторов через запятую (порядок сохраняется). 200:

```json
{
  "items": [
    {
      "id": 1, "name": "Р-7", "class_code": "RN", "class_name": "Ракеты-носители",
      "indices": ["8К71"], "first_launch_year": 1957,
      "propellant_names": ["керосин", "жидкий кислород"],
      "characteristics": [{"key": "launch_mass_t", "group": "Ракета-носитель", "label": "Стартовая масса", "unit": "т", "value": 267}],
      "cover": {"url": "/images/products/r7-launch.jpg", "alt": "…", "caption": "…", "source": "Wikimedia Commons", "author": "Bill Ingalls", "license": "Public domain"}
    }
  ]
}
```

- 400 `invalid_query` — не 2–5 идентификаторов или нечисловой параметр.
- 404 — одно из изделий не найдено или не опубликовано.

Все вычисления сравнения (строки, различия, итоги, CSV) выполняет клиент по этим данным.

## 5. Хронология

### `GET /events`

| Параметр | Описание |
|---|---|
| `date_from`, `date_to` | границы периода, `ГГГГ-ММ-ДД`, включительно |
| `event_type` | код типа события (`first_launch`, `design_start`, `orbit`, `failure`, `retire`, `anniversary`) |
| `product_id` | id связанного изделия |
| `order` | `asc` (по умолчанию) / `desc` по дате |
| `page`, `page_size` | пагинация (по умолчанию 20) |

`EventItem`: `{ id, event_date, event_type: {code, name}, title, description, product:
ProductRef | null, site_name, source: SourceSummary | null, image: MediaImage | null }`.

Поле `product` может ссылаться на неопубликованную карточку — тогда `is_public: false`, и
клиент показывает название без ссылки. Неверные даты и неизвестный тип события → 400
`invalid_query`.

## 6. Справочники

`GET /references/{type}`; `GET /references/{type}/{id}`.

Поддерживаемые `type`:

| type | Элемент списка | Детальная запись |
|---|---|---|
| `organizations` | `OrganizationSummary` | `OrganizationDetail` |
| `persons` | `PersonSummary` | `PersonDetail` |
| `equipment-classes` | `EquipmentClassSummary` | `EquipmentClassDetail` |
| `sources` | `SourceSummary` | `SourceDetail` |
| `countries`, `families`, `propellants`, `launch-sites`, `event-types`, `source-types`, `roles` | справочные элементы | детальная страница не предусмотрена |

Параметры списка: `q` (поиск по доступным полям раздела), `page`, `page_size`.
Детальные страницы предусмотрены только для четырёх основных разделов.

- `OrganizationSummary`: `id, name, short_name, org_type, country, city, founded_year,
  closed_year, is_active, related_products_count, image`. `OrganizationDetail` добавляет
  `name_history: [{name, valid_from, valid_to}]` и
  `related_products: [{product: ProductRef, role: "разработчик"|"изготовитель"}]`.
- `PersonSummary`: `id, full_name, last_name, first_name, patronymic, birth_year, death_year,
  country, related_products_count, image`. `PersonDetail` добавляет `biography` и
  `related_products: [{product, role}]` (роль конструктора).
- `EquipmentClassSummary`: `id, code, name, parent_id, sort_order, product_count`.
  `EquipmentClassDetail` добавляет `parent`, `children` и `products: ProductSummary[]`.
  `product_count` включает поддерево класса и только опубликованные карточки. В расширении
  1.1 в `EquipmentClassSummary` добавлено `image: MediaImage | null`.
- `SourceDetail`: поля `SourceSummary` + `related_products: [{product, page_ref, verified_on,
  next_check_on}]`.

Связанные изделия в публичных справочниках — только опубликованные. Ошибки: 404.

## 7. Подборки

Все методы требуют аутентификацию. Доступ только к собственным подборкам (иначе 403/404).

| Метод и путь | Описание |
|---|---|
| `GET /collections` | 200 `{items: CollectionSummary[]}` — свои подборки |
| `POST /collections` | тело `{title, description?, is_public?}`; 201 `CollectionDetail` |
| `GET /collections/{id}` | 200 `CollectionDetail` с составом |
| `PATCH /collections/{id}` | изменение `title`, `description`, `is_public`; 200 `CollectionDetail` |
| `DELETE /collections/{id}` | 204; состав удаляется вместе с подборкой |
| `POST /collections/{id}/items` | тело `{product_id, note?}`; 201 `CollectionDetail` |
| `DELETE /collections/{id}/items/{productId}` | 200 `CollectionDetail`; позиции перенумеровываются |
| `GET /collections/{id}/export` | 200, `text/csv; charset=utf-8`, вложение |

`CollectionSummary`: `{id, title, description, is_public, items_count, created_at}`.
`CollectionDetail`: `CollectionSummary` + `items: [{product: ProductSummary, position, note}]`.

Правила и ошибки:

- название 1–120 символов, уникально среди подборок пользователя (без учёта регистра) — 400
  `validation_error` с `fields.title`;
- описание до 1000 символов;
- в подборке не более 50 изделий: 422 `collection_full`;
- повторное добавление изделия: 409 `duplicate_item`;
- добавить можно только опубликованное изделие; иначе 404;
- `items_count` поддерживается автоматически.

CSV подборки: UTF-8 с BOM, разделитель `;`, строка заголовков
`Позиция;Наименование;Класс;Индекс;Год первого пуска;Примечание`, конец строки CRLF.

## 8. Избранное

| Метод и путь | Описание |
|---|---|
| `GET /favorites` | 200 `{items: ProductSummary[]}` |
| `PUT /favorites/{productId}` | добавление (идемпотентно), 200 `{ok: true, is_favorite: true}` |
| `DELETE /favorites/{productId}` | удаление (идемпотентно), 200 `{ok: true, is_favorite: false}` |

Требуется вход. Добавлять можно только опубликованные изделия; иначе 404.

## 9. Служебная сводка

`GET /service/summary` — только редактор/администратор.

```json
{
  "cards_total": 48,
  "cards_published": 16,
  "cards_without_sources": 32,
  "average_completeness": 6.8,
  "sources_total": 11,
  "events_total": 9,
  "organizations_total": 15,
  "persons_total": 8,
  "collections_total": 5,
  "users_total": 6
}
```

`users_total` равно `null` для редактора. Полнота карточки — по 8 признакам (BR-15):
описание длиннее 40 символов, семейство, разработчик, изготовитель, год первого пуска,
обозначения, источники, характеристики класса. Остальные отчёты (активность редакторов,
рейтинг, статистика пусков, суточная статистика, CSV-выгрузки) выполняются на сервере и
доступны в Django Admin.

## 10. Соответствие таблицам БД ass_rkt

| Ресурс API | Основные таблицы/представления |
|---|---|
| `/products` (список) | `product`, `equipment_class`, `family`, `country`, `organization`, `product_alias`, `launcher`, `product_status`; публичный отбор — `v_current_products` |
| `/products/{id}` | `product`, `product_alias`, `launcher`, `launcher_propellant`, `spacecraft`, `upper_stage`, `engine`, `engine_propellant`, `stage`, `stage_engine`, `product_link`, `product_designer`, `launch`, `product_source`, `source`, `source_type`, `organization`, `person`, `launch_site` |
| `/compare` | те же таблицы, что для карточки, для выбранных `ids` |
| `/events` | `event`, `event_type`, `product`, `launch_site`, `source` |
| `/references/organizations` | `organization`, `organization_name_history`, `product` |
| `/references/persons` | `person`, `product_designer`, `product` |
| `/references/equipment-classes` | `equipment_class`, `product` |
| `/references/sources` | `source`, `source_type`, `product_source`, `product` |
| `/collections*` | `collection`, `collection_item`, `product` |
| `/favorites*` | `favorite`, `product` |
| `/auth/*` | `app_user`, `role` |
| `/service/summary` | `product`, `product_source`, `source`, `event`, `organization`, `person`, `collection`, `app_user`; в реальном backend — `v_card_quality`, `v_daily_activity`, `v_editor_activity`, `v_launch_stats` |

Триггеры и процедуры БД (проверка источника перед публикацией, лимит подборки, синхронизация
счётчиков, архивация) остаются серверной зоной ответственности. Клиент не дублирует прикладную
логику достоверности.

Таблица выше описывает **актуальную** схему. Таблиц `media_image` и `product_media` в ней нет:
они появляются только после миграции из раздела 12. До миграции реальный backend не сможет
отдавать `cover`/`gallery`/`image`; mock использует отдельный `mock/media.json`.

## 11. Демонстрационный API (mock): отличия и ограничения

- Реализован в `mock/api.ts`, подключается Vite-плагином только при `VITE_API_MODE=mock`.
- Данные — из `mock/seed.json` (сгенерирован из `docs/sql/04_seed.sql`). Состояние (сессии,
  новые пользователи, подборки, избранное) хранится в памяти и сбрасывается при перезапуске.
- Изображения в mock приходят из отдельного `mock/media.json` (расширение 1.1): это не
  результат генерации из SQL и не отражение полей БД. Файлы лежат в `public/images/`; URL
  относительные (`/images/...`). При отсутствии записи в media-карте API возвращает `null`.
- Демо-пароль всех seed-учётных записей — `demo12345`; в реальной БД пароли хранятся только как
  необратимые хеши и задаются отдельно.
- В демо-подборки и избранное попадают только опубликованные изделия (фильтрация при
  инициализации API и при операциях).
- `POST /auth/password` в mock не инвалидирует другие сессии; блокировка входа хранится в
  памяти.
- Нет административных эндпоинтов создания/изменения карточек, импорта, отчётов и архивации:
  в демо они заменены служебной сводкой и пояснениями.
- Mock не проверяет CSRF-токен; реальный backend обязан это делать.
- `GET /api/v1/` возвращает служебную информацию о демо-API (не является частью публичного
  контракта).
- Контракт намеренно расширяет перечень методов из раздела 16 требований (фасеты, детальные
  справочники, подборки, избранное, служебная сводка) в пределах модели БД и ТЗ. Полный
  перечень — в OpenAPI.

## 12. Изображения (расширение контракта 1.1)

> **Статус.** В актуальной SQL-схеме (`docs/sql/01_schema.sql`) нет ни таблиц, ни полей для
> изображений. Ниже описано расширение API и **предлагаемая** миграция. Оно не входит в
> текущий `docs/sql/` и не должно считаться уже существующими полями БД. В mock-режиме
> изображения поставляются отдельным файлом `mock/media.json`; `mock/seed.json` и
> `docs/sql/04_seed.sql` не изменялись.
> Проект DDL вынесен в `docs/sql/12_media_extension.proposed.sql` (файл не применялся).

### 12.1. Объект `MediaImage`

```json
{
  "url": "/images/products/r7-launch.jpg",
  "alt": "Ракета-носитель «Союз-ФГ» стартует с космодрома Байконур",
  "caption": "Пуск ракеты-носителя «Союз-ФГ» семейства Р-7 с кораблём «Союз ТМА-9», 18 сентября 2006 года.",
  "source": "Wikimedia Commons",
  "source_url": "https://commons.wikimedia.org/wiki/File:Sojuz_TMA-9_into_flight.jpg",
  "author": "Bill Ingalls",
  "license": "Public domain",
  "license_url": null,
  "width": 1491,
  "height": 2369
}
```

Обязательные поля: `url`, `alt`, `caption`, `source`, `author`, `license`. `source_url`,
`license_url`, `width`, `height` — необязательные. Клиент допускает только локальные пути
от корня сайта и `http(s)`-URL; `javascript:`, `data:` и protocol-relative ссылки
отбрасываются. `gallery` не дублирует `cover`.

### 12.2. Где появляются поля

| Ресурс/схема | Поле | Значение |
|---|---|---|
| `ProductSummary`, `ProductRef`, `CompareItem` | `cover` | `MediaImage \| null` |
| `ProductCard` | `cover`, `gallery` | обложка и дополнительные изображения |
| `DesignerRef` | `image` | портрет конструктора или `null` |
| `EventItem` | `image` | изображение события или `null` |
| `OrganizationSummary` / `OrganizationDetail` | `image` | фотография организации или `null` |
| `PersonSummary` / `PersonDetail` | `image` | портрет персоны или `null` |
| `EquipmentClassSummary` / `EquipmentClassDetail` | `image` | представительное изображение класса |

Отсутствие изображения — всегда `null`; интерфейс показывает собственную нейтральную
иллюстрацию-заглушку с подписью. Обложки разделов (каталог, хронология, вход и т. п.) —
клиентские медиа-ассеты `src/data/site-media.json`, они не являются сущностями БД.

### 12.3. Требуемое изменение схемы БД (проект)

Рекомендуется вынести метаданные изображений в отдельную таблицу и хранить файлы в
файловом хранилище (как требует ТЗ), а в БД — относительный путь и атрибуцию:

```sql
CREATE TABLE media_image (
    id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    file_path   varchar(500) NOT NULL UNIQUE, -- путь в хранилище, не публичный URL
    mime_type   varchar(40) NOT NULL
                CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
    alt         varchar(500) NOT NULL,
    caption     varchar(1000) NOT NULL,
    source      varchar(200) NOT NULL,
    source_url  varchar(500),
    author      varchar(300) NOT NULL,
    license     varchar(100) NOT NULL,
    license_url varchar(500),
    width       integer,
    height      integer,
    created_by  integer REFERENCES app_user (id) ON UPDATE CASCADE ON DELETE SET NULL,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE product_media (
    product_id  integer NOT NULL REFERENCES product (id) ON UPDATE CASCADE ON DELETE CASCADE,
    image_id    integer NOT NULL REFERENCES media_image (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    role        varchar(10) NOT NULL DEFAULT 'gallery'
                CHECK (role IN ('cover', 'gallery')),
    position    smallint NOT NULL DEFAULT 1 CHECK (position > 0),
    PRIMARY KEY (product_id, image_id),
    CONSTRAINT product_media_position_uk UNIQUE (product_id, role, position)
);
CREATE UNIQUE INDEX product_media_one_cover_uk
    ON product_media (product_id) WHERE role = 'cover';

ALTER TABLE organization   ADD COLUMN primary_image_id integer
    REFERENCES media_image (id) ON UPDATE CASCADE ON DELETE SET NULL;
ALTER TABLE person         ADD COLUMN primary_image_id integer
    REFERENCES media_image (id) ON UPDATE CASCADE ON DELETE SET NULL;
ALTER TABLE equipment_class ADD COLUMN primary_image_id integer
    REFERENCES media_image (id) ON UPDATE CASCADE ON DELETE SET NULL;
ALTER TABLE event          ADD COLUMN primary_image_id integer
    REFERENCES media_image (id) ON UPDATE CASCADE ON DELETE SET NULL;
```

После миграции нужно:

1. обновить представления (`v_product_card`, `v_current_products` или добавить отдельное
   представление обложек) — сейчас они изображений не возвращают;
2. добавить в сериализаторы DRF источник `cover`/`gallery`/`image` и вычисление публичного
   URL из `file_path`;
3. проверять файлы (MIME, размер, расширение) при загрузке и хранить их вне корня
   приложения; резервное копирование файлов — вместе с БД;
4. не удалять файл, пока на него ссылаются `product_media` или `primary_image_id`;
5. включить новые поля в OpenAPI-схемы и тесты контракта.

Демонстрационная реализация уже отдаёт эти поля из `mock/media.json` через `mock/api.ts`.
Клиентские компоненты атрибуции — `src/components/ui/MediaFigure.tsx`; проверки —
`scripts/visual-check.mjs`, `scripts/e2e-check.mjs`, `mock/api.test.ts`,
`src/lib/media.test.ts`. Подробный каталог файлов и лицензий — в [MEDIA.md](MEDIA.md).
