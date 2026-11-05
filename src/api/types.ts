

export type RoleCode = 'guest' | 'user' | 'editor' | 'admin';
export type ProductStatusCode =
  | 'в разработке'
  | 'эксплуатируется'
  | 'снята с эксплуатации'
  | 'отменена';
export type AliasType =
  | 'название'
  | 'индекс разработчика'
  | 'индекс заказчика'
  | 'английское название'
  | 'сокращение';
export type SortOrder = 'asc' | 'desc';
export type CatalogSortKey =
  | 'name'
  | 'first_launch_year'
  | 'launch_mass_t'
  | 'payload_leo_t'
  | 'length_m'
  | 'stages_count';

export interface User {
  id: number;
  login: string;
  email: string;
  display_name: string;
  role: RoleCode;
  role_name: string;
  is_active: boolean;
  created_at: string | null;
}

export interface AuthResponse {
  token?: string;
  user: User;
}

export interface MeResponse {
  user: User | null;
}

export interface Pagination {
  page: number;
  page_size: number;
  total: number;
  pages: number;
}

export interface Paginated<T> {
  items: T[];
  pagination: Pagination;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export interface ApiErrorBody {
  error: ApiErrorPayload;
}


export interface MediaImage {

  url: string;

  alt: string;

  caption: string;

  source: string;

  author: string;

  license: string;

  source_url?: string | null;

  license_url?: string | null;
  width?: number | null;
  height?: number | null;
}



export interface CountryRef {
  id: number;
  code: string;
  name: string;
}

export interface ClassRef {
  id: number;
  code: string;
  name: string;
}

export interface ProductRef {
  id: number;
  name: string;
  class_code: string;
  class_name: string;

  cover: MediaImage | null;

  is_public: boolean;
}

export interface OrganizationRef {
  id: number;
  name: string;
  short_name: string;
  org_type: string;
}

export interface OrganizationSummary {
  id: number;
  name: string;
  short_name: string;
  org_type: string;
  country: CountryRef | null;
  city: string | null;
  founded_year: number | null;
  closed_year: number | null;
  is_active: boolean;
  related_products_count: number;
  image: MediaImage | null;
}

export interface OrganizationNameHistory {
  name: string;
  valid_from: number | null;
  valid_to: number | null;
}

export interface RelatedProduct {
  product: ProductRef;
  role: string;
}

export interface OrganizationDetail extends OrganizationSummary {
  name_history: OrganizationNameHistory[];
  related_products: RelatedProduct[];
}

export interface PersonSummary {
  id: number;
  full_name: string;
  last_name: string;
  first_name: string;
  patronymic: string | null;
  birth_year: number | null;
  death_year: number | null;
  country: CountryRef | null;
  related_products_count: number;
  image: MediaImage | null;
}

export interface PersonDetail extends PersonSummary {
  biography: string | null;
  related_products: RelatedProduct[];
}

export interface EquipmentClassSummary {
  id: number;
  code: string;
  name: string;
  parent_id: number | null;
  sort_order: number;
  product_count: number;
  image: MediaImage | null;
}

export interface EquipmentClassDetail extends EquipmentClassSummary {
  parent: { id: number; code: string; name: string } | null;
  children: EquipmentClassSummary[];
  products: ProductSummary[];
}

export interface SourceSummary {
  id: number;
  source_type_code: string;
  source_type_name: string;
  title: string;
  authors: string | null;
  publisher: string | null;
  year: number | null;
  url: string | null;
  isbn: string | null;
  accessed_on: string | null;
  note: string | null;
}

export interface SourceDetail extends SourceSummary {
  related_products: Array<{
    product: ProductRef;
    page_ref: string | null;
    verified_on: string | null;
    next_check_on: string | null;
  }>;
}

export interface EventTypeRef {
  id: number;
  code: string;
  name: string;
}

export interface SourceTypeRef {
  id: number;
  code: string;
  name: string;
}

export interface FamilyRef {
  id: number;
  name: string;
  class: { id: number; code: string; name: string } | null;
  country: CountryRef | null;
  description: string | null;
}

export interface LaunchSiteRef {
  id: number;
  name: string;
  country: CountryRef | null;
  location: string | null;
  first_launch_year: number | null;
}

export interface PropellantSummary {
  id: number;
  name: string;
  kind: string;
  formula: string | null;
}

export interface RoleRef {
  id: number;
  code: string;
  name: string;
  description: string | null;
}



export interface ProductSummary {
  id: number;
  name: string;
  class_code: string;
  class_name: string;
  family_name: string | null;
  country_name: string | null;
  status: ProductStatusCode;
  developer_name: string | null;
  manufacturer_name: string | null;
  indices: string[];
  first_launch_year: number | null;
  launch_mass_t: number | null;
  payload_leo_t: number | null;
  is_published: boolean;
  cover: MediaImage | null;
}

export interface CatalogQuery {
  q?: string;
  class?: string;
  purpose?: string;
  period_from?: number;
  period_to?: number;
  developer?: number;
  propellant?: number;
  stages?: number;
  mass_min?: number;
  mass_max?: number;
  country?: number;
  family?: number;
  status?: ProductStatusCode;
  sort?: CatalogSortKey;
  order?: SortOrder;
  page?: number;
  page_size?: number;
}

export interface CatalogFacets {
  classes: Array<{ code: string; name: string; parent_code: string | null; count: number }>;
  countries: Array<{ id: number; name: string; count: number }>;
  families: Array<{ id: number; name: string; class_code: string; count: number }>;
  developers: Array<{ id: number; name: string; short_name: string; count: number }>;
  propellants: Array<{ id: number; name: string; count: number }>;
  purposes: Array<{ value: string; count: number }>;
  statuses: Array<{ value: ProductStatusCode; count: number }>;
  stages: Array<{ value: number; count: number }>;
  ranges: {
    year_min: number | null;
    year_max: number | null;
    mass_min: number | null;
    mass_max: number | null;
    stages_min: number | null;
    stages_max: number | null;
  };
}



export interface Characteristic {
  key: string;
  group: string;
  label: string;
  unit: string | null;
  value: number | string | null;
}

export interface Alias {
  alias: string;
  alias_type: AliasType | string;
}

export interface PropellantRef {
  name: string;
  kind: string;
  formula: string | null;
  role: string;
}

export interface StageEngine {
  product_id: number;
  name: string;
  count: number;
  is_public: boolean;
}

export interface StageDTO {
  id: number;
  stage_no: number;
  stage_type: string;
  name: string;
  dry_mass_kg: number | null;
  propellant_mass_kg: number | null;
  engines: StageEngine[];
}

export interface ProductLinkDTO {
  direction: 'outgoing' | 'incoming';
  relation_type: string;
  product: ProductRef;
  note: string | null;
}

export interface EngineRef {
  product_id: number;
  name: string;
  count: number | null;
  stage_no: number | null;
  is_public: boolean;
}

export interface LaunchDTO {
  id: number;
  launch_date: string;
  role: 'носитель' | 'полезная нагрузка';
  launcher: ProductRef | null;
  payload: ProductRef | null;
  payload_designation: string | null;
  site_name: string | null;
  result: string;
  orbit: string | null;
  is_manned: boolean;
  note: string | null;
}

export interface SourceLink {
  source: SourceSummary;
  page_ref: string | null;
  verified_on: string | null;
  next_check_on: string | null;
}

export interface DesignerRef {
  person_id: number;
  full_name: string;
  role: string;
  image: MediaImage | null;
}

export interface ProductCard {
  id: number;
  name: string;
  class: ClassRef;
  family: { id: number; name: string } | null;
  country: CountryRef;
  status: ProductStatusCode;
  developer: OrganizationRef | null;
  manufacturer: OrganizationRef | null;
  design_start_year: number | null;
  first_launch_year: number | null;
  service_start_year: number | null;
  service_end_year: number | null;
  description: string | null;
  is_published: boolean;
  actualized_on: string | null;
  aliases: Alias[];
  characteristics: Characteristic[];
  propellants: PropellantRef[];
  stages: StageDTO[];
  links: ProductLinkDTO[];
  engines: EngineRef[];
  designers: DesignerRef[];
  launches: LaunchDTO[];
  sources: SourceLink[];
  launches_count: number;
  successful_launches_count: number;
  cover: MediaImage | null;

  gallery: MediaImage[];
}



export interface CompareItem {
  id: number;
  name: string;
  class_code: string;
  class_name: string;
  indices: string[];
  first_launch_year: number | null;
  propellant_names: string[];
  characteristics: Characteristic[];
  cover: MediaImage | null;
}

export interface CompareResponse {
  items: CompareItem[];
}



export interface EventItem {
  id: number;
  event_date: string;
  event_type: { code: string; name: string };
  title: string;
  description: string | null;
  product: ProductRef | null;
  site_name: string | null;
  source: SourceSummary | null;
  image: MediaImage | null;
}



export interface CollectionSummary {
  id: number;
  title: string;
  description: string | null;
  is_public: boolean;
  items_count: number;
  created_at: string;
}

export interface CollectionItem {
  product: ProductSummary;
  position: number;
  note: string | null;
}

export interface CollectionDetail extends CollectionSummary {
  items: CollectionItem[];
}

export interface CollectionsResponse {
  items: CollectionSummary[];
}

export interface CollectionInput {
  title: string;
  description?: string | null;
  is_public?: boolean;
}

export interface FavoritesResponse {
  items: ProductSummary[];
}



export interface ReferenceMap {
  organizations: OrganizationSummary;
  persons: PersonSummary;
  'equipment-classes': EquipmentClassSummary;
  sources: SourceSummary;
  countries: CountryRef;
  families: FamilyRef;
  propellants: PropellantSummary;
  'launch-sites': LaunchSiteRef;
  'event-types': EventTypeRef;
  'source-types': SourceTypeRef;
  roles: RoleRef;
}

export interface ReferenceDetailMap {
  organizations: OrganizationDetail;
  persons: PersonDetail;
  'equipment-classes': EquipmentClassDetail;
  sources: SourceDetail;
}

export type ReferenceType = keyof ReferenceMap;
export type ReferenceDetailType = keyof ReferenceDetailMap;



export interface ServiceSummary {
  cards_total: number;
  cards_published: number;
  cards_without_sources: number;
  average_completeness: number;
  sources_total: number;
  events_total: number;
  organizations_total: number;
  persons_total: number;
  collections_total: number;
  users_total: number | null;
}
