

export interface SeedCountry {
  id: number;
  code: string;
  name: string;
  is_current: boolean;
}

export interface SeedOrganization {
  id: number;
  name: string;
  short_name: string;
  org_type: string;
  country_id: number | null;
  city: string | null;
  founded_year: number | null;
  closed_year: number | null;
  is_active: boolean;
  history: Array<{ name: string; valid_from: number | null; valid_to: number | null }>;
}

export interface SeedPerson {
  id: number;
  last_name: string;
  first_name: string;
  patronymic: string | null;
  birth_year: number | null;
  death_year: number | null;
  country_id: number | null;
  biography: string | null;
}

export interface SeedEquipmentClass {
  id: number;
  code: string;
  name: string;
  parent_id: number | null;
  sort_order: number | null;
}

export interface SeedFamily {
  id: number;
  name: string;
  class_id: number;
  country_id: number | null;
  description: string | null;
}

export interface SeedPropellant {
  id: number;
  name: string;
  kind: string;
  formula: string | null;
}

export interface SeedLaunchSite {
  id: number;
  name: string;
  country_id: number | null;
  location: string | null;
  first_launch_year: number | null;
}

export interface SeedLookup {
  id: number;
  code: string;
  name: string;
}

export interface SeedSource {
  id: number;
  source_type_id: number;
  title: string;
  authors: string | null;
  publisher: string | null;
  year: number | null;
  url: string | null;
  isbn: string | null;
  accessed_on: string | null;
  note: string | null;
}

export interface SeedRole {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

export interface SeedUser {
  id: number;
  login: string;
  email: string;
  display_name: string;
  role_id: number;
  is_active: boolean;
  created_at: string | null;
}

export interface SeedProduct {
  id: number;
  name: string;
  class_id: number;
  family_id: number | null;
  country_id: number;
  status: string;
  developer_org_id: number;
  manufacturer_org_id: number;
  design_start_year: number | null;
  first_launch_year: number | null;
  service_start_year: number | null;
  service_end_year: number | null;
  description: string | null;
  is_published: boolean;
}

export interface SeedLauncher {
  product_id: number;
  launch_mass_t: number | null;
  length_m: number | null;
  diameter_m: number | null;
  stages_count: number | null;
  payload_leo_t: number | null;
  payload_geo_t: number | null;
  payload_sso_t: number | null;
}

export interface SeedPropellantLink {
  product_id?: number;
  engine_product_id?: number;
  propellant_id: number;
  role: string;
}

export interface SeedSpacecraft {
  product_id: number;
  purpose: string | null;
  orbit_type: string | null;
  mass_dry_kg: number | null;
  mass_max_kg: number | null;
  crew_capacity: number | null;
  power_w: number | null;
  lifetime_years: number | null;
}

export interface SeedEngine {
  product_id: number;
  thrust_vacuum_kn: number | null;
  thrust_sea_kn: number | null;
  isp_vacuum_s: number | null;
  isp_sea_s: number | null;
  chamber_pressure_mpa: number | null;
  engine_mass_kg: number | null;
}

export interface SeedUpperStage {
  product_id: number;
  propellant_mass_kg: number | null;
  thrust_kn: number | null;
  restarts: number | null;
  engine_product_id: number | null;
}

export interface SeedStage {
  id: number;
  product_id: number;
  stage_no: number;
  stage_type: string;
  name: string;
  dry_mass_kg: number | null;
  propellant_mass_kg: number | null;
}

export interface SeedStageEngine {
  stage_id: number;
  engine_product_id: number;
  engine_count: number;
}

export interface SeedAlias {
  product_id: number;
  alias: string;
  alias_type: string;
}

export interface SeedDesigner {
  product_id: number;
  person_id: number;
  designer_role: string;
}

export interface SeedProductLink {
  product_id: number;
  related_product_id: number;
  relation_type: string;
  note: string | null;
}

export interface SeedProductSource {
  product_id: number;
  source_id: number;
  page_ref: string | null;
  verified_on: string | null;
}

export interface SeedLaunch {
  id: number;
  launch_date: string;
  launcher_id: number;
  payload_id: number | null;
  payload_designation: string | null;
  site_id: number;
  result: string;
  orbit: string | null;
  is_manned: boolean;
  note: string | null;
}

export interface SeedEvent {
  id: number;
  event_date: string;
  event_type_id: number;
  title: string;
  description: string | null;
  product_id: number | null;
  site_id: number | null;
  source_id: number | null;
}

export interface SeedCollection {
  id: number;
  user_id: number;
  title: string;
  description: string | null;
  is_public: boolean;
}

export interface SeedCollectionItem {
  collection_id: number;
  product_id: number;
  position: number;
  note: string | null;
}

export interface SeedFavorite {
  user_id: number;
  product_id: number;
}

export interface SeedData {
  meta: { generated_from: string; generated_at: string; source_version: string };
  countries: SeedCountry[];
  organizations: SeedOrganization[];
  persons: SeedPerson[];
  equipment_classes: SeedEquipmentClass[];
  families: SeedFamily[];
  propellants: SeedPropellant[];
  launch_sites: SeedLaunchSite[];
  event_types: SeedLookup[];
  source_types: SeedLookup[];
  sources: SeedSource[];
  roles: SeedRole[];
  users: SeedUser[];
  products: SeedProduct[];
  launchers: SeedLauncher[];
  launcher_propellants: SeedPropellantLink[];
  spacecraft: SeedSpacecraft[];
  engines: SeedEngine[];
  upper_stages: SeedUpperStage[];
  engine_propellants: SeedPropellantLink[];
  stages: SeedStage[];
  stage_engines: SeedStageEngine[];
  product_aliases: SeedAlias[];
  product_designers: SeedDesigner[];
  product_links: SeedProductLink[];
  product_sources: SeedProductSource[];
  launches: SeedLaunch[];
  events: SeedEvent[];
  collections: SeedCollection[];
  collection_items: SeedCollectionItem[];
  favorites: SeedFavorite[];
}
