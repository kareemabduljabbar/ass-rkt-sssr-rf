import { request, requestBlob, type QueryParams, type QueryValue } from './http';
import type {
  AuthResponse,
  CatalogFacets,
  CatalogQuery,
  CollectionDetail,
  CollectionsResponse,
  CompareResponse,
  CountryRef,
  EquipmentClassDetail,
  EquipmentClassSummary,
  EventItem,
  EventTypeRef,
  FamilyRef,
  FavoritesResponse,
  LaunchSiteRef,
  MeResponse,
  OrganizationDetail,
  OrganizationSummary,
  Paginated,
  PersonDetail,
  PersonSummary,
  ProductCard,
  ProductSummary,
  PropellantSummary,
  ReferenceDetailMap,
  ReferenceMap,
  RoleRef,
  ServiceSummary,
  SortOrder,
  SourceDetail,
  SourceSummary,
  SourceTypeRef,
} from './types';

function compactQuery(params: object): QueryParams {
  const result: QueryParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    result[key] = value as QueryValue;
  }
  return result;
}

export interface EventListParams {
  date_from?: string;
  date_to?: string;
  event_type?: string;
  product_id?: number;
  order?: SortOrder;
  page?: number;
  page_size?: number;
}

export interface ReferenceListParams {
  q?: string;
  page?: number;
  page_size?: number;
}

export interface LoginInput {
  login: string;
  password: string;
}

export interface RegisterInput {
  login: string;
  email: string;
  display_name: string;
  password: string;
}

export interface ChangePasswordInput {
  current_password: string;
  new_password: string;
}



export function getProducts(query: CatalogQuery, signal?: AbortSignal): Promise<Paginated<ProductSummary>> {
  return request<Paginated<ProductSummary>>('/products', { query: compactQuery(query), signal });
}

export function getProductFacets(signal?: AbortSignal): Promise<CatalogFacets> {
  return request<CatalogFacets>('/products/facets', { signal });
}

export function getProduct(id: number, signal?: AbortSignal): Promise<ProductCard> {
  return request<ProductCard>(`/products/${id}`, { signal });
}

export function getCompare(ids: number[], signal?: AbortSignal): Promise<CompareResponse> {
  return request<CompareResponse>('/compare', { query: { ids: ids.join(',') }, signal });
}



export function getEvents(params: EventListParams, signal?: AbortSignal): Promise<Paginated<EventItem>> {
  return request<Paginated<EventItem>>('/events', { query: compactQuery(params), signal });
}



export function getReferences<K extends keyof ReferenceMap>(
  type: K,
  params: ReferenceListParams = {},
  signal?: AbortSignal,
): Promise<Paginated<ReferenceMap[K]>> {
  return request<Paginated<ReferenceMap[K]>>(`/references/${type}`, {
    query: compactQuery(params),
    signal,
  });
}

export function getReference<K extends keyof ReferenceDetailMap>(
  type: K,
  id: number,
  signal?: AbortSignal,
): Promise<ReferenceDetailMap[K]> {
  return request<ReferenceDetailMap[K]>(`/references/${type}/${id}`, { signal });
}



export function getMe(signal?: AbortSignal): Promise<MeResponse> {
  return request<MeResponse>('/auth/me', { signal });
}

export function login(input: LoginInput, signal?: AbortSignal): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/token', { method: 'POST', body: input, signal });
}

export function register(input: RegisterInput, signal?: AbortSignal): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/register', { method: 'POST', body: input, signal });
}

export function logout(signal?: AbortSignal): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/auth/logout', { method: 'POST', body: {}, signal });
}

export function changePassword(input: ChangePasswordInput, signal?: AbortSignal): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/auth/password', { method: 'POST', body: input, signal });
}



export function getCollections(signal?: AbortSignal): Promise<CollectionsResponse> {
  return request<CollectionsResponse>('/collections', { signal });
}

export function createCollection(
  input: { title: string; description?: string | null; is_public?: boolean },
  signal?: AbortSignal,
): Promise<CollectionDetail> {
  return request<CollectionDetail>('/collections', { method: 'POST', body: input, signal });
}

export function getCollection(id: number, signal?: AbortSignal): Promise<CollectionDetail> {
  return request<CollectionDetail>(`/collections/${id}`, { signal });
}

export function updateCollection(
  id: number,
  input: { title?: string; description?: string | null; is_public?: boolean },
  signal?: AbortSignal,
): Promise<CollectionDetail> {
  return request<CollectionDetail>(`/collections/${id}`, { method: 'PATCH', body: input, signal });
}

export function deleteCollection(id: number, signal?: AbortSignal): Promise<void> {
  return request<void>(`/collections/${id}`, { method: 'DELETE', signal });
}

export function addCollectionItem(
  collectionId: number,
  productId: number,
  note?: string,
  signal?: AbortSignal,
): Promise<CollectionDetail> {
  return request<CollectionDetail>(`/collections/${collectionId}/items`, {
    method: 'POST',
    body: { product_id: productId, ...(note ? { note } : {}) },
    signal,
  });
}

export function removeCollectionItem(
  collectionId: number,
  productId: number,
  signal?: AbortSignal,
): Promise<CollectionDetail> {
  return request<CollectionDetail>(`/collections/${collectionId}/items/${productId}`, {
    method: 'DELETE',
    signal,
  });
}

export function getCollectionCsv(collectionId: number, signal?: AbortSignal): Promise<Blob> {
  return requestBlob(`/collections/${collectionId}/export`, { signal });
}



export function getFavorites(signal?: AbortSignal): Promise<FavoritesResponse> {
  return request<FavoritesResponse>('/favorites', { signal });
}

export function addFavorite(productId: number, signal?: AbortSignal): Promise<{ ok: boolean; is_favorite: boolean }> {
  return request<{ ok: boolean; is_favorite: boolean }>(`/favorites/${productId}`, {
    method: 'PUT',
    signal,
  });
}

export function removeFavorite(productId: number, signal?: AbortSignal): Promise<{ ok: boolean; is_favorite: boolean }> {
  return request<{ ok: boolean; is_favorite: boolean }>(`/favorites/${productId}`, {
    method: 'DELETE',
    signal,
  });
}



export function getServiceSummary(signal?: AbortSignal): Promise<ServiceSummary> {
  return request<ServiceSummary>('/service/summary', { signal });
}


export type {
  CountryRef,
  EquipmentClassDetail,
  EquipmentClassSummary,
  EventTypeRef,
  FamilyRef,
  LaunchSiteRef,
  OrganizationDetail,
  OrganizationSummary,
  PersonDetail,
  PersonSummary,
  PropellantSummary,
  RoleRef,
  SourceDetail,
  SourceSummary,
  SourceTypeRef,
};
