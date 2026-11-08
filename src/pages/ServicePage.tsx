import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive,
  BarChart3,
  BookOpenCheck,
  Database,
  ExternalLink,
  History,
  Lock,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import { ADMIN_URL, API_MODE } from '@/api/http';
import { getServiceSummary } from '@/api/endpoints';
import { useApi } from '@/hooks/useApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatNumber } from '@/lib/format';
import { productEditUrl } from '@/lib/navigation';
import { useAuth } from '@/state/AuthContext';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { InlineNotice, LoadingState, EmptyState, ErrorState } from '@/components/ui/StateViews';
import { LoginRequired } from '@/components/ui/LoginRequired';

interface ActionCard {
  icon: typeof BookOpenCheck;
  title: string;
  description: string;
}

const EDITOR_ACTIONS: ActionCard[] = [
  {
    icon: BookOpenCheck,
    title: 'Ведение карточек',
    description:
      'Создание, изменение и удаление записей: изделия, характеристики, ступени, двигатели, связи, события и источники. Карточка публикуется только с источником.',
  },
  {
    icon: Upload,
    title: 'Публикация и снятие с публикации',
    description:
      'Управление признаком публикации. Неопубликованные карточки не видны обычным посетителям; публикация фиксируется в журнале отдельным событием.',
  },
  {
    icon: History,
    title: 'Журнал изменений',
    description:
      'Просмотр журнала: кто, когда и что изменил, включая операции публикации. Записи журнала не редактируются вручную.',
  },
];

const ADMIN_ACTIONS: ActionCard[] = [
  {
    icon: Users,
    title: 'Пользователи и роли',
    description:
      'Управление учётными записями, ролями и активностью пользователей. Редактор не имеет доступа к этим операциям.',
  },
  {
    icon: Upload,
    title: 'Импорт и экспорт данных',
    description:
      'Импорт данных администратором одной транзакцией с отчётом об ошибках по строкам; экспорт — UTF-8 CSV с разделителем «;».',
  },
  {
    icon: BarChart3,
    title: 'Отчёты и контроль качества',
    description:
      'Полнота карточек, активность редакторов, статистика пусков, перечень карточек без источников, суточная статистика и выгрузка CSV.',
  },
  {
    icon: Archive,
    title: 'Архивация изделий',
    description:
      'Логическая архивация изделий со статусом «снята с эксплуатации» с сохранением JSON-снимка. Физическое удаление связанных изделий запрещено.',
  },
  {
    icon: Database,
    title: 'Резервирование и регламент',
    description:
      'Ежедневное резервное копирование, хранение копий не менее 30 дней, контроль регламентных задач и восстановления.',
  },
];

function AdminLink({ label = 'Открыть в панели' }: { label?: string }) {
  if (!ADMIN_URL) {
    return <span className="admin-card__unavailable">Панель администрирования не подключена</span>;
  }
  return (
    <a
      href={ADMIN_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="btn btn--secondary btn--sm"
    >
      {label}
      <ExternalLink size={14} aria-hidden="true" />
      <span className="visually-hidden"> (откроется в новой вкладке)</span>
    </a>
  );
}

function ActionGrid({ actions }: { actions: ActionCard[] }) {
  return (
    <ul className="admin-grid">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <li key={action.title} className="card admin-card">
            <span className="admin-card__icon" aria-hidden="true">
              <Icon size={20} />
            </span>
            <h3 className="admin-card__title">{action.title}</h3>
            <p className="admin-card__desc">{action.description}</p>
            <div className="admin-card__action">
              <AdminLink />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ServicePage() {
  useDocumentTitle('Служебный раздел');
  const { user, loading } = useAuth();
  const [searchParams] = useSearchParams();
  const productParam = searchParams.get('product');
  const productId = productParam && /^\d+$/.test(productParam) ? Number(productParam) : null;
  const isStaff = user?.role === 'editor' || user?.role === 'admin';
  const summary = useApi(
    (signal) => (isStaff ? getServiceSummary(signal) : Promise.resolve(null)),
    [user?.id, isStaff],
  );

  if (loading) {
    return (
      <div className="page service-page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Служебный раздел' }]} />
          <LoadingState label="Проверка прав доступа…" rows={3} />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page service-page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Служебный раздел' }]} />
          <h1 className="page-title">Служебный раздел</h1>
          <LoginRequired
            title="Войдите, чтобы открыть служебный раздел"
            description="Служебный раздел доступен редактору и администратору. Войдите в учётную запись с соответствующей ролью."
            next="/service"
          />
        </div>
      </div>
    );
  }

  if (!isStaff) {
    return (
      <div className="page service-page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Служебный раздел' }]} />
          <h1 className="page-title">Служебный раздел</h1>
          <EmptyState
            title="Недостаточно прав"
            description="Служебный раздел доступен редактору и администратору. Ваша роль — «Пользователь»: доступны каталог, справочники, сравнение, личные подборки и избранное."
            icon={<Lock size={22} />}
            action={
              <Link to="/catalog" className="btn btn--primary">
                Перейти в каталог
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const service = summary.data;
  const isAdmin = user.role === 'admin';
  const editHref = productId !== null ? productEditUrl(productId) : null;

  const statCards: Array<{ label: string; value: string }> = service
    ? [
        { label: 'Карточек всего', value: formatNumber(service.cards_total) },
        { label: 'Опубликовано', value: formatNumber(service.cards_published) },
        { label: 'Карточек без источников', value: formatNumber(service.cards_without_sources) },
        { label: 'Средняя полнота', value: `${service.average_completeness} из 8` },
        { label: 'Источников', value: formatNumber(service.sources_total) },
        { label: 'Событий', value: formatNumber(service.events_total) },
        { label: 'Организаций', value: formatNumber(service.organizations_total) },
        { label: 'Персоналий', value: formatNumber(service.persons_total) },
        { label: 'Подборок', value: formatNumber(service.collections_total) },
        ...(service.users_total !== null
          ? [{ label: 'Пользователей', value: formatNumber(service.users_total) }]
          : []),
      ]
    : [];

  return (
    <div className="page service-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Служебный раздел' }]} />
        <header className="page-head">
          <div className="page-head__main">
            <p className="eyebrow">Служебный раздел · {user.role_name}</p>
            <h1 className="page-title">Редакторская работа и администрирование</h1>
            <p className="page-lead">
              Служебные операции выполняются в штатной панели Django Admin. Публичный клиент
              показывает только доступные роли действия; окончательная проверка прав — на сервере.
            </p>
          </div>
        </header>

        {productId !== null ? (
          <InlineNotice
            tone={editHref ? 'info' : 'warning'}
            title={`Редактирование карточки №${productId}`}
            action={
              editHref ? (
                <a
                  href={editHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--primary btn--sm"
                >
                  Открыть в Django Admin
                  <ExternalLink size={14} aria-hidden="true" />
                  <span className="visually-hidden"> (откроется в новой вкладке)</span>
                </a>
              ) : undefined
            }
          >
            <p>
              {editHref
                ? 'Изменения карточки, её характеристик, связей и источников вносятся в панели администрирования. После сохранения изменения фиксируются в журнале.'
                : 'В этой конфигурации панель администрирования не подключена. Редактирование выполняется в Django Admin после указания адреса панели в VITE_ADMIN_URL; до этого карточка доступна только для просмотра.'}
            </p>
          </InlineNotice>
        ) : null}

        {API_MODE === 'mock' ? (
          <InlineNotice tone="info" title="Демонстрационный режим API">
            <p>
              Локальный mock-API отдаёт данные каталога, справочников и подборок, но не выполняет
              редакторские операции, импорт и резервное копирование. Они выполняются на сервере
              Django; ниже показаны сводные показатели, рассчитанные по демонстрационному набору.
            </p>
          </InlineNotice>
        ) : null}

        <section className="card product-section" aria-labelledby="service-summary-title">
          <div className="section-head">
            <span className="section-head__icon" aria-hidden="true">
              <BarChart3 size={17} />
            </span>
            <h2 className="section-head__title" id="service-summary-title">
              Сводка по данным
            </h2>
          </div>
          {summary.loading && !service ? <LoadingState label="Загрузка сводки…" rows={2} /> : null}
          {summary.error ? (
            <ErrorState
              title="Не удалось загрузить сводку"
              message={summary.error}
              onRetry={summary.reload}
            />
          ) : null}
          {service ? (
            <>
              <dl className="stat-grid">
                {statCards.map((card) => (
                  <div key={card.label} className="stat-card">
                    <dt>{card.label}</dt>
                    <dd>{card.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="field__hint">
                Полнота карточки оценивается по восьми признакам: описание, семейство, разработчик,
                изготовитель, год первого пуска, обозначения, источники и характеристики класса.
              </p>
            </>
          ) : null}
        </section>

        <section className="service-actions" aria-labelledby="service-editor-title">
          <div className="section-head">
            <span className="section-head__icon" aria-hidden="true">
              <BookOpenCheck size={17} />
            </span>
            <h2 className="section-head__title" id="service-editor-title">
              Доступно редактору
            </h2>
          </div>
          <ActionGrid actions={EDITOR_ACTIONS} />
        </section>

        {isAdmin ? (
          <section className="service-actions" aria-labelledby="service-admin-title">
            <div className="section-head">
              <span className="section-head__icon" aria-hidden="true">
                <ShieldCheck size={17} />
              </span>
              <h2 className="section-head__title" id="service-admin-title">
                Дополнительно администратору
              </h2>
            </div>
            <ActionGrid actions={ADMIN_ACTIONS} />
          </section>
        ) : null}

        <p className="service-note">
          <ShieldCheck size={16} aria-hidden="true" />
          Действия администратора и редактора подчиняются аудиту. Ролевые ограничения применяются на
          сервере, а не только в интерфейсе.
        </p>
      </div>
    </div>
  );
}
