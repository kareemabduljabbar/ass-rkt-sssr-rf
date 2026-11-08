import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  BookUser,
  Boxes,
  Building2,
  ExternalLink,
  History,
  Link2,
  Rocket,
  UserRound,
} from 'lucide-react';
import { getReference } from '@/api/endpoints';
import { safeExternalUrl } from '@/api/http';
import type {
  EquipmentClassDetail,
  OrganizationDetail,
  PersonDetail,
  ProductRef,
  SourceDetail,
} from '@/api/types';
import { useApi } from '@/hooks/useApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  formatDate,
  formatLifespan,
  formatYear,
  formatYearSpan,
  MISSING,
} from '@/lib/format';
import { isReferenceTabType, referenceTab, type ReferenceTabType } from '@/lib/references';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { MediaFigure } from '@/components/ui/MediaFigure';
import { ProductRefLink } from '@/components/ui/ProductRefLink';
import { ErrorState, LoadingState, MissingValue } from '@/components/ui/StateViews';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { NotFoundPage } from './NotFoundPage';

function DetailSectionHead({
  icon,
  title,
  id,
}: {
  icon?: ReactNode;
  title: string;
  id: string;
}) {
  return (
    <div className="section-head">
      {icon ? (
        <span className="section-head__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <h2 className="section-head__title" id={id}>
        {title}
      </h2>
    </div>
  );
}

function RelatedProducts({
  items,
}: {
  items: Array<{ product: ProductRef; role: string }>;
}) {
  if (items.length === 0) {
    return <p className="muted">Связанные изделия не указаны.</p>;
  }
  return (
    <ul className="related-list">
      {items.map((item, index) => (
        <li key={`${item.product.id}-${index}`} className="related-item">
          <ProductRefLink product={item.product} />
          <span className="reference-role">{item.role}</span>
        </li>
      ))}
    </ul>
  );
}

function detailTitle(type: ReferenceTabType, data: unknown): string {
  if (!data) return referenceTab(type).singular;
  switch (type) {
    case 'organizations':
      return (data as OrganizationDetail).short_name;
    case 'persons':
      return (data as PersonDetail).full_name;
    case 'equipment-classes':
      return (data as EquipmentClassDetail).name;
    case 'sources':
      return (data as SourceDetail).title;
  }
}

function OrganizationView({ org }: { org: OrganizationDetail }) {
  return (
    <>
      <header className="page-head ref-detail-head ref-detail-head--with-media">
        <div className="page-head__main">
          <p className="eyebrow">{referenceTab('organizations').singular} · {org.org_type}</p>
          <h1 className="page-title">{org.short_name}</h1>
          <p className="page-lead">{org.name}</p>
        </div>
        <div className="ref-detail-head__media">
          <MediaFigure
            image={org.image}
            variant="cover"
            priority
            placeholderLabel="Фотография организации не предоставлена"
          />
        </div>
      </header>

      <div className="detail-column">
        <section className="card product-section" aria-labelledby="org-info-title">
          <DetailSectionHead icon={<Building2 size={17} />} title="Сведения об организации" id="org-info-title" />
          <dl className="meta-grid">
            <div className="meta-grid__item">
              <dt>Полное наименование</dt>
              <dd>{org.name}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Тип организации</dt>
              <dd>{org.org_type}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Страна</dt>
              <dd>{org.country?.name ?? <MissingValue />}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Город</dt>
              <dd>{org.city ?? <MissingValue />}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Годы существования</dt>
              <dd>{formatYearSpan(org.founded_year, org.closed_year, org.is_active)}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Активность</dt>
              <dd>{org.is_active ? 'Действует' : 'Деятельность прекращена'}</dd>
            </div>
          </dl>
        </section>

        <section className="card product-section" aria-labelledby="org-history-title">
          <DetailSectionHead icon={<History size={17} />} title="Исторические наименования" id="org-history-title" />
          {org.name_history.length === 0 ? (
            <p className="muted">Исторические наименования не указаны.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table responsive-table">
                <caption className="visually-hidden">Исторические наименования организации</caption>
                <thead>
                  <tr>
                    <th scope="col">Наименование</th>
                    <th scope="col">Годы</th>
                  </tr>
                </thead>
                <tbody>
                  {org.name_history.map((item) => (
                    <tr key={`${item.name}-${item.valid_from ?? ''}`}>
                      <th scope="row" data-label="Наименование">
                        {item.name}
                      </th>
                      <td data-label="Годы">
                        {formatYearSpan(item.valid_from, item.valid_to, item.valid_to === null)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card product-section" aria-labelledby="org-products-title">
          <DetailSectionHead
            icon={<Link2 size={17} />}
            title={`Связанные изделия${org.related_products.length > 0 ? ` · ${org.related_products.length}` : ''}`}
            id="org-products-title"
          />
          <RelatedProducts items={org.related_products} />
        </section>
      </div>
    </>
  );
}

function PersonView({ person }: { person: PersonDetail }) {
  return (
    <>
      <header className="page-head ref-detail-head ref-detail-head--with-media">
        <div className="page-head__main">
          <p className="eyebrow">{referenceTab('persons').singular}</p>
          <h1 className="page-title">{person.full_name}</h1>
          <p className="page-lead">
            Годы жизни: {formatLifespan(person.birth_year, person.death_year)}
            {person.country ? ` · ${person.country.name}` : ''}
          </p>
        </div>
        <div className="ref-detail-head__media ref-detail-head__media--portrait">
          <MediaFigure
            image={person.image}
            variant="portrait"
            priority
            placeholderLabel="Портрет не предоставлен"
          />
        </div>
      </header>

      <div className="detail-column">
        <section className="card product-section" aria-labelledby="person-info-title">
          <DetailSectionHead icon={<UserRound size={17} />} title="Сведения" id="person-info-title" />
          <dl className="meta-grid">
            <div className="meta-grid__item">
              <dt>Фамилия, имя, отчество</dt>
              <dd>{person.full_name}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Годы жизни</dt>
              <dd>{formatLifespan(person.birth_year, person.death_year)}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Страна</dt>
              <dd>{person.country?.name ?? <MissingValue />}</dd>
            </div>
          </dl>
        </section>

        <section className="card product-section" aria-labelledby="person-bio-title">
          <DetailSectionHead icon={<BookUser size={17} />} title="Биография" id="person-bio-title" />
          {person.biography ? (
            <p className="prose">{person.biography}</p>
          ) : (
            <p className="muted">Биография не заполнена.</p>
          )}
        </section>

        <section className="card product-section" aria-labelledby="person-products-title">
          <DetailSectionHead
            icon={<Link2 size={17} />}
            title={`Связанные изделия${person.related_products.length > 0 ? ` · ${person.related_products.length}` : ''}`}
            id="person-products-title"
          />
          <RelatedProducts items={person.related_products} />
        </section>
      </div>
    </>
  );
}

function EquipmentClassView({ cls }: { cls: EquipmentClassDetail }) {
  return (
    <>
      <header className="page-head ref-detail-head ref-detail-head--with-media">
        <div className="page-head__main">
          <p className="eyebrow">Класс техники · {cls.code}</p>
          <h1 className="page-title">{cls.name}</h1>
          <p className="page-lead">
            Иерархический справочник типов техники. Показаны только опубликованные карточки.
          </p>
        </div>
        <div className="page-head__actions">
          <Link to={`/catalog?class=${encodeURIComponent(cls.code)}`} className="btn btn--primary">
            Открыть в каталоге
          </Link>
        </div>
        <div className="ref-detail-head__media">
          <MediaFigure
            image={cls.image}
            variant="cover"
            priority
            placeholderLabel="Иллюстрация класса не предоставлена"
          />
        </div>
      </header>

      <div className="detail-column">
        <section className="card product-section" aria-labelledby="class-info-title">
          <DetailSectionHead icon={<Boxes size={17} />} title="Сведения о классе" id="class-info-title" />
          <dl className="meta-grid">
            <div className="meta-grid__item">
              <dt>Код</dt>
              <dd className="mono">{cls.code}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Родительский класс</dt>
              <dd>
                {cls.parent ? (
                  <Link to={`/references/equipment-classes/${cls.parent.id}`} className="text-link">
                    {cls.parent.name}
                  </Link>
                ) : (
                  <MissingValue label="корневой класс" />
                )}
              </dd>
            </div>
            <div className="meta-grid__item">
              <dt>Дочерние классы</dt>
              <dd>
                {cls.children.length > 0 ? (
                  <ul className="inline-list">
                    {cls.children.map((child) => (
                      <li key={child.id}>
                        <Link
                          to={`/references/equipment-classes/${child.id}`}
                          className="text-link"
                        >
                          {child.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <MissingValue label="дочерних классов нет" />
                )}
              </dd>
            </div>
            <div className="meta-grid__item">
              <dt>Изделий в каталоге</dt>
              <dd>{cls.product_count}</dd>
            </div>
          </dl>
        </section>

        <section className="card product-section" aria-labelledby="class-products-title">
          <DetailSectionHead
            icon={<Rocket size={17} />}
            title={`Изделия класса${cls.products.length > 0 ? ` · ${cls.products.length}` : ''}`}
            id="class-products-title"
          />
          {cls.products.length === 0 ? (
            <p className="muted">
              В опубликованном каталоге нет изделий этого класса. Класс может содержать изделия,
              которые ещё не опубликованы.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table responsive-table">
                <caption className="visually-hidden">Изделия выбранного класса техники</caption>
                <thead>
                  <tr>
                    <th scope="col">Наименование</th>
                    <th scope="col">Класс</th>
                    <th scope="col">Первый пуск</th>
                    <th scope="col">Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {cls.products.map((product) => (
                    <tr key={product.id}>
                      <th scope="row" data-label="Наименование">
                        <Link to={`/catalog/${product.id}`} className="ref-title">
                          {product.name}
                        </Link>
                        {product.indices.length > 0 ? (
                          <span className="row-sub mono">{product.indices.join(' · ')}</span>
                        ) : null}
                      </th>
                      <td data-label="Класс">{product.class_name}</td>
                      <td data-label="Первый пуск">
                        {product.first_launch_year !== null ? (
                          formatYear(product.first_launch_year)
                        ) : (
                          <MissingValue />
                        )}
                      </td>
                      <td data-label="Статус">
                        <StatusBadge status={product.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function SourceView({ source }: { source: SourceDetail }) {
  const external = safeExternalUrl(source.url);
  return (
    <>
      <header className="page-head ref-detail-head">
        <div className="page-head__main">
          <p className="eyebrow">{referenceTab('sources').singular} · {source.source_type_name}</p>
          <h1 className="page-title">{source.title}</h1>
          <p className="page-lead">
            {source.authors ?? MISSING}
            {source.year !== null ? ` · ${source.year}` : ''}
          </p>
        </div>
      </header>

      <div className="detail-column">
        <section className="card product-section" aria-labelledby="source-info-title">
          <DetailSectionHead icon={<BookOpen size={17} />} title="Библиографические сведения" id="source-info-title" />
          <dl className="meta-grid">
            <div className="meta-grid__item">
              <dt>Тип источника</dt>
              <dd>{source.source_type_name}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Автор / организация</dt>
              <dd>{source.authors ?? <MissingValue />}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Издательство</dt>
              <dd>{source.publisher ?? <MissingValue />}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Год</dt>
              <dd>{source.year !== null ? formatYear(source.year) : <MissingValue />}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>ISBN</dt>
              <dd className="mono">{source.isbn ?? <MissingValue />}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Адрес в сети</dt>
              <dd>
                {external ? (
                  <a
                    href={external}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="source-item__url"
                  >
                    <span className="mono">{source.url}</span>
                    <ExternalLink size={14} aria-hidden="true" />
                    <span className="visually-hidden"> (откроется в новой вкладке)</span>
                  </a>
                ) : source.url ? (
                  <span className="mono">{source.url}</span>
                ) : (
                  <MissingValue />
                )}
              </dd>
            </div>
            <div className="meta-grid__item">
              <dt>Дата обращения</dt>
              <dd>{formatDate(source.accessed_on)}</dd>
            </div>
            <div className="meta-grid__item">
              <dt>Примечание</dt>
              <dd>{source.note ?? <MissingValue />}</dd>
            </div>
          </dl>
        </section>

        <section className="card product-section" aria-labelledby="source-products-title">
          <DetailSectionHead
            icon={<Link2 size={17} />}
            title={`Связанные изделия${source.related_products.length > 0 ? ` · ${source.related_products.length}` : ''}`}
            id="source-products-title"
          />
          {source.related_products.length === 0 ? (
            <p className="muted">Источник пока не связан ни с одним опубликованным изделием.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table responsive-table">
                <caption className="visually-hidden">Изделия, связанные с источником</caption>
                <thead>
                  <tr>
                    <th scope="col">Изделие</th>
                    <th scope="col">Страница / фрагмент</th>
                    <th scope="col">Проверено</th>
                    <th scope="col">Следующая проверка</th>
                  </tr>
                </thead>
                <tbody>
                  {source.related_products.map((item) => (
                    <tr key={`${item.product.id}-${item.page_ref ?? ''}`}>
                      <th scope="row" data-label="Изделие">
                        <ProductRefLink product={item.product} />
                      </th>
                      <td data-label="Страница / фрагмент">{item.page_ref ?? <MissingValue />}</td>
                      <td data-label="Проверено">
                        <time dateTime={item.verified_on ?? undefined}>
                          {formatDate(item.verified_on)}
                        </time>
                      </td>
                      <td data-label="Следующая проверка">
                        <time dateTime={item.next_check_on ?? undefined}>
                          {formatDate(item.next_check_on)}
                        </time>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function ReferenceDetailContent({ type, id }: { type: ReferenceTabType; id: number }) {
  const tab = referenceTab(type);
  const response = useApi((signal) => getReference(type, id, signal), [type, id]);
  const data = response.data;
  useDocumentTitle(detailTitle(type, data));

  if (response.loading && !data) {
    return (
      <div className="page references-page">
        <div className="container">
          <Breadcrumbs
            items={[
              { label: 'Справочники', to: '/references' },
              { label: tab.label, to: `/references/${type}` },
              { label: tab.singular },
            ]}
          />
          <LoadingState label="Загрузка записи справочника…" rows={4} />
        </div>
      </div>
    );
  }

  if (response.error || !data) {
    const notFound = (response.error ?? '').toLowerCase().includes('не найдена');
    return (
      <div className="page references-page">
        <div className="container">
          <Breadcrumbs
            items={[
              { label: 'Справочники', to: '/references' },
              { label: tab.label, to: `/references/${type}` },
              { label: tab.singular },
            ]}
          />
          <ErrorState
            title={notFound ? 'Запись справочника не найдена' : 'Не удалось загрузить запись'}
            message={
              response.error ??
              'Запись справочника не найдена. Возможно, адрес устарел.'
            }
            onRetry={response.reload}
            action={
              <Link to={`/references/${type}`} className="btn btn--secondary">
                К списку
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const title = detailTitle(type, data);

  return (
    <div className="page references-page reference-detail-page">
      <div className="container">
        <Breadcrumbs
          items={[
            { label: 'Справочники', to: '/references' },
            { label: tab.label, to: `/references/${type}` },
            { label: title },
          ]}
        />
        <Link to={`/references/${type}`} className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          К разделу «{tab.label}»
        </Link>

        {type === 'organizations' ? <OrganizationView org={data as OrganizationDetail} /> : null}
        {type === 'persons' ? <PersonView person={data as PersonDetail} /> : null}
        {type === 'equipment-classes' ? (
          <EquipmentClassView cls={data as EquipmentClassDetail} />
        ) : null}
        {type === 'sources' ? <SourceView source={data as SourceDetail} /> : null}
      </div>
    </div>
  );
}

export function ReferenceDetailPage() {
  const { type, id: idParam } = useParams<{ type: string; id: string }>();
  if (!isReferenceTabType(type)) {
    return (
      <NotFoundPage
        title="Справочник не найден"
        description="В адресе указан неизвестный раздел справочников. Доступны организации, персоналии, типы техники и источники."
      />
    );
  }
  const id = idParam && /^\d+$/.test(idParam) ? Number(idParam) : null;
  if (id === null) {
    return (
      <NotFoundPage
        title="Запись справочника не найдена"
        description="Идентификатор записи в адресе некорректен. Откройте раздел справочника и выберите запись из списка."
      />
    );
  }
  return (
    <ReferenceDetailContent type={type as ReferenceTabType} id={id} />
  );
}
