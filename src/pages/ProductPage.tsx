import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  FolderPlus,
  Gauge,
  GitCompareArrows,
  Images,
  Info,
  Layers,
  Pencil,
  Printer,
  Star,
} from 'lucide-react';
import {
  addFavorite,
  getFavorites,
  getProduct,
  removeFavorite,
} from '@/api/endpoints';
import { errorMessage, safeExternalUrl } from '@/api/http';
import type { Characteristic } from '@/api/types';
import { useApi } from '@/hooks/useApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatDate, formatWithUnit, formatYear, MISSING, quoteName } from '@/lib/format';
import { productEditUrl } from '@/lib/navigation';
import { useAuth } from '@/state/AuthContext';
import { useCompare } from '@/state/CompareContext';
import { useToast } from '@/state/ToastContext';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { CollectionPickerDialog } from '@/components/collections/CollectionPickerDialog';
import { AuthPromptModal } from '@/components/ui/AuthPromptModal';
import { MediaFigure } from '@/components/ui/MediaFigure';
import { ProductRefLink } from '@/components/ui/ProductRefLink';
import {
  EmptyState,
  ErrorState,
  InlineNotice,
  LoadingState,
  MissingValue,
} from '@/components/ui/StateViews';
import { LaunchResultBadge, StatusBadge } from '@/components/ui/StatusBadge';

function SectionHead({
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

interface EngineLinkProps {
  product_id: number;
  name: string;
  is_public: boolean;
  count?: number | null;
}

function EngineLink({ product_id, name, is_public, count }: EngineLinkProps) {
  const content = (
    <>
      {name}
      {count && count > 1 ? <span className="engine-count"> × {count}</span> : null}
    </>
  );
  if (!is_public) {
    return (
      <span className="product-ref product-ref--unpublished">
        {content}
        <span className="product-ref__status">не опубликовано</span>
      </span>
    );
  }
  return (
    <Link to={`/catalog/${product_id}`} className="product-ref">
      {content}
    </Link>
  );
}

function groupCharacteristics(characteristics: Characteristic[]): Array<{ name: string; items: Characteristic[] }> {
  const map = new Map<string, Characteristic[]>();
  for (const characteristic of characteristics) {
    const list = map.get(characteristic.group);
    if (list) list.push(characteristic);
    else map.set(characteristic.group, [characteristic]);
  }
  return [...map.entries()].map(([name, items]) => ({ name, items }));
}

function SpecValue({ characteristic }: { characteristic: Characteristic }) {
  if (characteristic.value === null || characteristic.value === '') return <MissingValue />;
  return (
    <span className={typeof characteristic.value === 'number' ? 'mono' : undefined}>
      {formatWithUnit(characteristic.value, characteristic.unit)}
    </span>
  );
}

export function ProductPage() {
  const { id: idParam } = useParams<{ id: string }>();
  const location = useLocation();
  const numericId = idParam && /^\d+$/.test(idParam) ? Number(idParam) : null;
  const card = useApi(
    (signal) => (numericId !== null ? getProduct(numericId, signal) : Promise.resolve(null)),
    [numericId],
  );
  const product = card.data;
  useDocumentTitle(
    product ? product.name : card.error ? 'Карточка не найдена' : 'Карточка изделия',
  );

  const { user, loading: authLoading } = useAuth();
  const { notify } = useToast();
  const { has: hasCompare, toggle: toggleCompare } = useCompare();
  const favorites = useApi(
    (signal) => (user ? getFavorites(signal) : Promise.resolve(null)),
    [user?.id],
  );
  const [favorite, setFavorite] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [loginPrompt, setLoginPrompt] = useState(false);
  const [collectionPickerOpen, setCollectionPickerOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      setFavorite(false);
    } else if (!favorites.loading && favorites.data) {
      setFavorite(favorites.data.items.some((item) => item.id === numericId));
    }
  }, [user, favorites.loading, favorites.data, numericId]);

  const fromState = (location.state as { from?: unknown } | null)?.from;
  const fromSearch = typeof fromState === 'string' ? fromState.replace(/^\?/, '') : '';
  const catalogHref = fromSearch ? `/catalog?${fromSearch}` : '/catalog';

  const groups = useMemo(
    () => (product ? groupCharacteristics(product.characteristics) : []),
    [product],
  );

  if (numericId === null) {
    return (
      <div className="page product-page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: 'Карточка не найдена' }]} />
          <EmptyState
            title="Карточка не найдена"
            description="В адресе указан некорректный идентификатор изделия. Откройте каталог и выберите карточку из списка."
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

  if (card.loading && !product) {
    return (
      <div className="page product-page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Каталог', to: catalogHref }, { label: 'Карточка изделия' }]} />
          <LoadingState label="Загрузка карточки изделия…" rows={5} />
        </div>
      </div>
    );
  }

  if (card.error || !product) {
    const notFound = (card.error ?? '').toLowerCase().includes('не найдена');
    return (
      <div className="page product-page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Каталог', to: catalogHref }, { label: 'Карточка изделия' }]} />
          <ErrorState
            title={notFound ? 'Карточка не найдена' : 'Не удалось загрузить карточку'}
            message={
              card.error ??
              'Карточка изделия не найдена. Возможно, она снята с публикации или адрес устарел.'
            }
            onRetry={card.reload}
            action={
              <Link to={catalogHref} className="btn btn--secondary">
                Перейти в каталог
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const isStaff = user?.role === 'editor' || user?.role === 'admin';
  const compareChecked = hasCompare(product.id);
  const editUrl = productEditUrl(product.id);
  const gallery = product.gallery ?? [];
  const sourceUrl = (url: string | null): string | null => safeExternalUrl(url);
  const currentNext = `${location.pathname}${location.search}`;
  const handleCompare = () => {
    const result = toggleCompare({ id: product.id, name: product.name });
    if (result === 'limit') {
      notify(
        'info',
        'В сравнении уже 5 изделий. Снимите отметку с одного из них, чтобы добавить новое.',
      );
    }
  };

  const handleFavorite = async () => {
    if (!user) {
      setLoginPrompt(true);
      return;
    }
    setFavoriteBusy(true);
    try {
      if (favorite) {
        await removeFavorite(product.id);
        setFavorite(false);
        notify('success', `Изделие ${quoteName(product.name)} удалено из избранного.`);
      } else {
        await addFavorite(product.id);
        setFavorite(true);
        notify('success', `Изделие ${quoteName(product.name)} добавлено в избранное.`);
      }
    } catch (error) {
      notify('error', errorMessage(error));
    } finally {
      setFavoriteBusy(false);
    }
  };

  const handleCollection = () => {
    if (authLoading) return;
    if (!user) {
      setLoginPrompt(true);
      return;
    }
    setCollectionPickerOpen(true);
  };

  const metaRows: Array<{ label: string; value: ReactNode }> = [
    { label: 'Тип техники', value: product.class.name },
    { label: 'Страна', value: product.country.name },
    {
      label: 'Семейство',
      value: product.family ? (
        <Link to={`/catalog?family=${product.family.id}`} className="text-link">
          {product.family.name}
        </Link>
      ) : (
        <MissingValue />
      ),
    },
    {
      label: 'Начало разработки',
      value: <span className="mono">{formatYear(product.design_start_year)}</span>,
    },
    {
      label: 'Первый пуск',
      value: <span className="mono">{formatYear(product.first_launch_year)}</span>,
    },
    {
      label: 'Начало эксплуатации',
      value: <span className="mono">{formatYear(product.service_start_year)}</span>,
    },
    {
      label: 'Окончание эксплуатации',
      value: <span className="mono">{formatYear(product.service_end_year)}</span>,
    },
  ];

  return (
    <div className="page product-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Каталог', to: catalogHref }, { label: product.name }]} />

        {fromSearch ? (
          <Link to={catalogHref} className="back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            К результатам отбора
          </Link>
        ) : null}

        {!product.is_published && isStaff ? (
          <InlineNotice tone="warning" title="Карточка не опубликована">
            <p>
              Обычные посетители не видят эту карточку. Публикация доступна редактору и
              администратору после указания хотя бы одного источника.
            </p>
          </InlineNotice>
        ) : null}

        <header className="product-hero">
          <div className="product-hero__main">
            <p className="eyebrow">Карточка изделия · {product.class.name}</p>
            <h1 className="product-title">{product.name}</h1>
            {product.aliases.length > 0 ? (
              <ul className="alias-list" aria-label="Альтернативные обозначения">
                {product.aliases.map((alias) => (
                  <li key={`${alias.alias_type}-${alias.alias}`} className="alias-chip">
                    <span className="mono">{alias.alias}</span>
                    <span className="alias-chip__type">{alias.alias_type}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="product-hero__media">
            <MediaFigure
              image={product.cover}
              variant="cover"
              priority
              placeholderLabel="Обложка карточки не предоставлена"
            />
          </div>
          <aside className="product-status" aria-label="Статус и актуальность сведений">
            <StatusBadge status={product.status} className="status-badge--lg" />
            <dl className="product-status__meta">
              <div>
                <dt>Сведения актуальны на</dt>
                <dd className="mono">{formatDate(product.actualized_on)}</dd>
              </div>
              <div>
                <dt>Публикация</dt>
                <dd>{product.is_published ? 'Опубликовано' : 'Не опубликовано'}</dd>
              </div>
              <div>
                <dt>Пуски в карточке</dt>
                <dd>
                  {product.launches_count > 0
                    ? `${product.launches_count} · успешных: ${product.successful_launches_count}`
                    : MISSING}
                </dd>
              </div>
            </dl>
          </aside>
        </header>

        <section className="card product-gallery" aria-labelledby="gallery-title">
          <SectionHead
            icon={<Images size={17} />}
            title={`Фотогалерея${gallery.length > 0 ? ` · ${gallery.length}` : ''}`}
            id="gallery-title"
          />
          {gallery.length > 0 ? (
            <div className="gallery-grid">
              {gallery.map((image, index) => (
                <MediaFigure
                  key={`${image.url}-${index}`}
                  image={image}
                  variant="gallery"
                />
              ))}
            </div>
          ) : (
            <MediaFigure
              image={null}
              variant="gallery"
              placeholderLabel="Дополнительные фотографии не предоставлены"
            />
          )}
        </section>

        <div className="product-layout">
          <div className="product-main">
            <section className="card product-section" aria-labelledby="overview-title">
              <SectionHead icon={<Info size={17} />} title="Общие сведения" id="overview-title" />
              <dl className="meta-grid">
                {metaRows.map((row) => (
                  <div key={row.label} className="meta-grid__item">
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="card product-section" aria-labelledby="specs-title">
              <SectionHead icon={<Gauge size={17} />} title="Характеристики" id="specs-title" />
              {groups.length === 0 ? (
                <p className="muted">Характеристики не заполнены.</p>
              ) : (
                groups.map((group) => (
                  <div className="spec-group" key={group.name}>
                    <h3 className="spec-group__title">{group.name}</h3>
                    <dl className="spec-list">
                      {group.items.map((characteristic) => (
                        <div className="spec-row" key={characteristic.key}>
                          <dt>{characteristic.label}</dt>
                          <dd>
                            <SpecValue characteristic={characteristic} />
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))
              )}
            </section>

            {product.stages.length > 0 ? (
              <section className="card product-section" aria-labelledby="stages-title" id="stages">
                <SectionHead
                  icon={<Layers size={17} />}
                  title={`Ступени · ${product.stages.length}`}
                  id="stages-title"
                />
                <div className="table-wrap">
                  <table className="data-table responsive-table stages-table">
                    <caption className="visually-hidden">
                      Ступени, их массы и установленные двигатели
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">№</th>
                        <th scope="col">Тип</th>
                        <th scope="col">Название</th>
                        <th scope="col" className="cell-number">
                          Сухая масса
                        </th>
                        <th scope="col" className="cell-number">
                          Масса топлива
                        </th>
                        <th scope="col">Двигатели</th>
                      </tr>
                    </thead>
                    <tbody>
                      {product.stages.map((stage) => (
                        <tr key={stage.id}>
                          <td className="mono" data-label="№">
                            {stage.stage_no}
                          </td>
                          <td data-label="Тип">{stage.stage_type}</td>
                          <td data-label="Название">{stage.name}</td>
                          <td className="cell-number" data-label="Сухая масса">
                            {stage.dry_mass_kg !== null ? (
                              formatWithUnit(stage.dry_mass_kg, 'кг')
                            ) : (
                              <MissingValue />
                            )}
                          </td>
                          <td className="cell-number" data-label="Масса топлива">
                            {stage.propellant_mass_kg !== null ? (
                              formatWithUnit(stage.propellant_mass_kg, 'кг')
                            ) : (
                              <MissingValue />
                            )}
                          </td>
                          <td data-label="Двигатели">
                            {stage.engines.length > 0 ? (
                              <ul className="inline-list">
                                {stage.engines.map((engine) => (
                                  <li key={engine.product_id}>
                                    <EngineLink
                                      product_id={engine.product_id}
                                      name={engine.name}
                                      is_public={engine.is_public}
                                      count={engine.count}
                                    />
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <MissingValue />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            <section className="card product-section" aria-labelledby="description-title">
              <SectionHead icon={<FileText size={17} />} title="Описание" id="description-title" />
              {product.description ? (
                <p className="prose">{product.description}</p>
              ) : (
                <p className="muted">Описание не заполнено.</p>
              )}
            </section>

            <section className="product-actions" aria-labelledby="actions-title">
              <h2 id="actions-title" className="visually-hidden">
                Действия с карточкой
              </h2>
              <div className="product-actions__row">
                <button type="button" className="btn btn--primary" onClick={handleCollection}>
                  <FolderPlus size={17} aria-hidden="true" />
                  В подборку
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={handleCompare}
                  aria-pressed={compareChecked}
                >
                  <GitCompareArrows size={17} aria-hidden="true" />
                  {compareChecked ? 'Убрать из сравнения' : 'К сравнению'}
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => void handleFavorite()}
                  aria-pressed={favorite}
                  disabled={favoriteBusy || authLoading}
                >
                  <Star size={17} aria-hidden="true" />
                  {favoriteBusy ? 'Сохранение…' : favorite ? 'В избранном' : 'В избранное'}
                </button>
                <button type="button" className="btn btn--secondary" onClick={() => window.print()}>
                  <Printer size={17} aria-hidden="true" />
                  Печать
                </button>
                {isStaff ? (
                  editUrl ? (
                    <a
                      href={editUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn--quiet"
                    >
                      <Pencil size={17} aria-hidden="true" />
                      Редактировать
                    </a>
                  ) : (
                    <Link to={`/service?product=${product.id}`} className="btn btn--quiet">
                      <Pencil size={17} aria-hidden="true" />
                      Редактировать
                    </Link>
                  )
                ) : null}
              </div>
              <p className="product-actions__hint">
                Отсутствующие значения отмечены как «нет данных». Числа приведены с единицами
                измерения, даты — в формате ГГГГ-ММ-ДД.
              </p>
              {user && favorites.error ? (
                <p className="field__hint" role="status">
                  Не удалось проверить избранное: {favorites.error}{' '}
                  <button type="button" className="link-button" onClick={favorites.reload}>
                    Повторить
                  </button>
                </p>
              ) : null}
            </section>
          </div>

          <aside className="product-aside">
            <section className="card aside-card" aria-labelledby="relations-title">
              <h2 className="aside-title" id="relations-title">
                Связи
              </h2>
              <dl className="relation-block">
                <div className="relation-row">
                  <dt>Разработчик</dt>
                  <dd>
                    {product.developer ? (
                      <Link
                        to={`/references/organizations/${product.developer.id}`}
                        className="text-link"
                        title={product.developer.name}
                      >
                        {product.developer.short_name}
                      </Link>
                    ) : (
                      <MissingValue />
                    )}
                  </dd>
                </div>
                <div className="relation-row">
                  <dt>Изготовитель</dt>
                  <dd>
                    {product.manufacturer ? (
                      <Link
                        to={`/references/organizations/${product.manufacturer.id}`}
                        className="text-link"
                        title={product.manufacturer.name}
                      >
                        {product.manufacturer.short_name}
                      </Link>
                    ) : (
                      <MissingValue />
                    )}
                  </dd>
                </div>
                <div className="relation-row">
                  <dt>Семейство</dt>
                  <dd>
                    {product.family ? (
                      <Link to={`/catalog?family=${product.family.id}`} className="text-link">
                        {product.family.name}
                      </Link>
                    ) : (
                      <MissingValue />
                    )}
                  </dd>
                </div>
                {product.stages.length > 0 ? (
                  <div className="relation-row">
                    <dt>Ступени</dt>
                    <dd>
                      <a href="#stages" className="text-link">
                        {product.stages.length} — перейти к разделу
                      </a>
                    </dd>
                  </div>
                ) : null}
              </dl>

              {product.designers.length > 0 ? (
                <div className="relation-group">
                  <h3 className="relation-group__title">Конструкторы</h3>
                  <ul className="relation-list">
                    {product.designers.map((designer) => (
                      <li key={`${designer.person_id}-${designer.role}`}>
                        <Link
                          to={`/references/persons/${designer.person_id}`}
                          className="text-link"
                        >
                          {designer.full_name}
                        </Link>
                        <span className="reference-role">{designer.role}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {product.engines.length > 0 ? (
                <div className="relation-group">
                  <h3 className="relation-group__title">Двигатели</h3>
                  <ul className="relation-list relation-list--inline">
                    {product.engines.map((engine) => (
                      <li key={engine.product_id}>
                        <EngineLink
                          product_id={engine.product_id}
                          name={engine.name}
                          is_public={engine.is_public}
                          count={engine.count}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {product.links.length > 0 ? (
                <div className="relation-group">
                  <h3 className="relation-group__title">Связанные изделия</h3>
                  <ul className="relation-links">
                    {product.links.map((link, index) => (
                      <li key={`${link.direction}-${link.product.id}-${index}`}>
                        <span className="relation-type">{link.relation_type}</span>
                        <ProductRefLink product={link.product} />
                        {link.note ? <span className="relation-note">{link.note}</span> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {product.launches.length > 0 ? (
                <div className="relation-group">
                  <h3 className="relation-group__title">Пуски</h3>
                  <ul className="launch-list">
                    {product.launches.map((launch) => (
                      <li key={launch.id} className="launch-item">
                        <div className="launch-item__head">
                          <time className="mono" dateTime={launch.launch_date}>
                            {formatDate(launch.launch_date)}
                          </time>
                          <LaunchResultBadge result={launch.result} />
                        </div>
                        <p className="launch-item__main">
                          {launch.role === 'носитель' ? (
                            launch.payload ? (
                              <ProductRefLink product={launch.payload} />
                            ) : (
                              launch.payload_designation ?? MISSING
                            )
                          ) : launch.launcher ? (
                            <>
                              Носитель:{' '}
                              <ProductRefLink product={launch.launcher} />
                            </>
                          ) : (
                            MISSING
                          )}
                        </p>
                        <p className="launch-item__meta">
                          {[launch.site_name, launch.orbit, launch.is_manned ? 'пилотируемый' : null]
                            .filter(Boolean)
                            .join(' · ') || MISSING}
                        </p>
                        {launch.note ? <p className="launch-item__note">{launch.note}</p> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>

            <section className="card aside-card" aria-labelledby="sources-title">
              <h2 className="aside-title" id="sources-title">
                Источники{product.sources.length > 0 ? ` · ${product.sources.length}` : ''}
              </h2>
              {product.sources.length === 0 ? (
                <p className="muted">Источники не указаны.</p>
              ) : (
                <ul className="source-list">
                  {product.sources.map((link) => {
                    const source = link.source;
                    const external = sourceUrl(source.url);
                    return (
                      <li key={source.id} className="source-item">
                        <div className="source-item__head">
                          <span className="tag">{source.source_type_name}</span>
                          <span className="mono source-item__type-code">
                            {source.source_type_code}
                          </span>
                        </div>
                        <h3 className="source-item__title">
                          <Link to={`/references/sources/${source.id}`} className="text-link">
                            {source.title}
                          </Link>
                        </h3>
                        {source.authors ? (
                          <p className="source-item__line">{source.authors}</p>
                        ) : null}
                        <p className="source-item__imprint">
                          {[source.publisher, source.year].filter(Boolean).join(', ') || MISSING}
                        </p>
                        {source.isbn ? (
                          <p className="source-item__line mono">ISBN {source.isbn}</p>
                        ) : null}
                        {external ? (
                          <a
                            href={external}
                            className="source-item__url"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <span className="mono">{source.url}</span>
                            <ExternalLink size={14} aria-hidden="true" />
                            <span className="visually-hidden"> (откроется в новой вкладке)</span>
                          </a>
                        ) : source.url ? (
                          <p className="source-item__line mono">{source.url}</p>
                        ) : null}
                        <dl className="source-item__meta">
                          <div>
                            <dt>Страница / фрагмент</dt>
                            <dd>{link.page_ref ?? MISSING}</dd>
                          </div>
                          <div>
                            <dt>Проверено</dt>
                            <dd>
                              <time dateTime={link.verified_on ?? undefined}>
                                {formatDate(link.verified_on)}
                              </time>
                            </dd>
                          </div>
                          <div>
                            <dt>Следующая проверка</dt>
                            <dd>
                              <time dateTime={link.next_check_on ?? undefined}>
                                {formatDate(link.next_check_on)}
                              </time>
                            </dd>
                          </div>
                        </dl>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </div>

      <AuthPromptModal
        open={loginPrompt}
        onClose={() => setLoginPrompt(false)}
        next={currentNext}
        title="Войдите, чтобы сохранить изделие"
        description="Добавление в подборку и избранное доступно зарегистрированным пользователям. После входа вы вернётесь к этой карточке."
      />

      <CollectionPickerDialog
        open={collectionPickerOpen}
        product={{ id: product.id, name: product.name }}
        onClose={() => setCollectionPickerOpen(false)}
      />
    </div>
  );
}
