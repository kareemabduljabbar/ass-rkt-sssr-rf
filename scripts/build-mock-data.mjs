
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sql = readFileSync(resolve(root, 'docs/sql/04_seed.sql'), 'utf8');



function skipSpace(source, index) {
  let i = index;
  while (i < source.length) {
    if (/\s/.test(source[i])) {
      i += 1;
      continue;
    }
    if (source[i] === '-' && source[i + 1] === '-') {
      const nl = source.indexOf('\n', i);
      i = nl === -1 ? source.length : nl + 1;
      continue;
    }
    break;
  }
  return i;
}

function readQuoted(source, index) {
  let i = index + 1;
  let out = '';
  while (i < source.length) {
    if (source[i] === "'") {
      if (source[i + 1] === "'") {
        out += "'";
        i += 2;
        continue;
      }
      return { value: out, next: i + 1 };
    }
    out += source[i];
    i += 1;
  }
  throw new Error('Незакрытая строка в SQL-наборе');
}

function readParen(source, index) {
  const start = index;
  let depth = 0;
  let i = index;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "'") {
      i = readQuoted(source, i).next;
      continue;
    }
    if (ch === '(') depth += 1;
    if (ch === ')') {
      depth -= 1;
      if (depth === 0) return { raw: source.slice(start + 1, i), next: i + 1 };
    }
    i += 1;
  }
  throw new Error('Незакрытая скобка в SQL-наборе');
}

function readValue(source, index) {
  const i = skipSpace(source, index);
  const ch = source[i];
  if (ch === "'") {
    const r = readQuoted(source, i);
    return { cell: { t: 'str', v: r.value }, next: r.next };
  }
  if (ch === '(') {
    const r = readParen(source, i);
    return { cell: { t: 'expr', v: r.raw }, next: r.next };
  }
  let j = i;
  while (j < source.length && !/[\s,)]/.test(source[j])) j += 1;
  const token = source.slice(i, j);
  if (/^date$/i.test(token)) {
    const k = skipSpace(source, j);
    if (source[k] === "'") {
      const r = readQuoted(source, k);
      return { cell: { t: 'str', v: r.value }, next: r.next };
    }
  }
  if (/^null$/i.test(token)) return { cell: { t: 'null' }, next: j };
  if (/^true$/i.test(token)) return { cell: { t: 'bool', v: true }, next: j };
  if (/^false$/i.test(token)) return { cell: { t: 'bool', v: false }, next: j };
  if (/^[+-]?\d+(?:\.\d+)?$/.test(token)) {
    return { cell: { t: 'num', v: Number(token) }, next: j };
  }
  return { cell: { t: 'raw', v: token }, next: j };
}

function parseTuple(source, index) {
  let i = skipSpace(source, index + 1);
  const cells = [];
  for (;;) {
    i = skipSpace(source, i);
    if (source[i] === ')') return { cells, next: i + 1 };
    const r = readValue(source, i);
    cells.push(r.cell);
    i = skipSpace(source, r.next);
    if (source[i] === ',') {
      i += 1;
      continue;
    }
    if (source[i] === ')') return { cells, next: i + 1 };
    throw new Error(`Неожиданный символ ${JSON.stringify(source[i])} около: ${source.slice(i - 60, i + 60)}`);
  }
}

function tableRows(table) {
  const insertRe = new RegExp(`INSERT\\s+INTO\\s+${table}\\b`, 'gi');
  const rows = [];
  let match;
  while ((match = insertRe.exec(sql))) {
    const valuesRe = /\bVALUES\b/gi;
    valuesRe.lastIndex = match.index + match[0].length;
    const vm = valuesRe.exec(sql);
    if (!vm) continue;
    let i = skipSpace(sql, vm.index + vm[0].length);
    while (sql[i] === '(') {
      const tuple = parseTuple(sql, i);
      rows.push(tuple.cells);
      i = skipSpace(sql, tuple.next);
      if (sql[i] === ',') {
        i = skipSpace(sql, i + 1);
        continue;
      }
      break;
    }
  }
  return rows;
}



const value = (cell) => {
  if (cell.t === 'null') return null;
  if (cell.t === 'expr') return { expr: cell.v };
  return cell.v;
};
const num = (v) => (v === null || v === undefined ? null : Number(v));
const text = (v) => (v === null || v === undefined ? null : String(v).trim() || null);
const lookup = (map, key, what) => {
  if (key === null || key === undefined) return null;
  if (typeof key === 'object' && 'expr' in key) return resolveExpr(key.expr, what);
  const found = map.get(String(key));
  if (found === undefined) throw new Error(`Не найдено ${what}: ${key}`);
  return found;
};

const exprTables = new Map();
function resolveExpr(expr, what = 'ссылку') {
  const m = /SELECT\s+id\s+FROM\s+(\w+)\s+WHERE\s+(\w+)\s*=\s*'((?:[^']|'')*)'/i.exec(expr);
  if (!m) throw new Error(`Не удалось разобрать подзапрос (${what}): ${expr}`);
  const table = m[1].toLowerCase();
  const key = m[3].replace(/''/g, "'");
  const resolver = exprTables.get(table);
  if (!resolver) throw new Error(`Нет справочника для подзапроса: ${table}`);
  return resolver(key);
}

function by(rows, keyFn) {
  const map = new Map();
  for (const row of rows) map.set(keyFn(row), row);
  return map;
}




const countries = tableRows('country').map((cells, i) => ({
  id: i + 1,
  code: text(value(cells[0])),
  name: text(value(cells[1])),
  is_current: Boolean(value(cells[2])),
}));
const countryByCode = new Map(countries.map((c) => [c.code, c.id]));
exprTables.set('country', (code) => lookup(countryByCode, code, 'страна'));


const orgRows = tableRows('organization');
const organizations = orgRows.map((cells, i) => ({
  id: i + 1,
  name: text(value(cells[0])),
  short_name: text(value(cells[1])),
  org_type: text(value(cells[2])),
  country_id: lookup(countryByCode, value(cells[3]), 'страна организации'),
  city: text(value(cells[4])),
  founded_year: num(value(cells[5])),
  closed_year: num(value(cells[6])),
  is_active: value(cells[6]) === null,
  history: [],
}));
const orgByShort = by(organizations, (o) => o.short_name);
const orgById = by(organizations, (o) => o.id);
for (const cells of tableRows('organization_name_history')) {
  const org = lookup(orgByShort, value(cells[0]), 'организация');
  org.history.push({
    name: text(value(cells[1])),
    valid_from: num(value(cells[2])),
    valid_to: num(value(cells[3])),
  });
}


const persons = tableRows('person').map((cells, i) => ({
  id: i + 1,
  last_name: text(value(cells[0])),
  first_name: text(value(cells[1])),
  patronymic: text(value(cells[2])),
  birth_year: num(value(cells[3])),
  death_year: num(value(cells[4])),
  country_id: lookup(countryByCode, value(cells[5]), 'страна персоналии'),
  biography: text(value(cells[6])),
}));
const personByLast = by(persons, (p) => p.last_name);
const personById = by(persons, (p) => p.id);


const classRows = tableRows('equipment_class');
const equipmentClasses = classRows.map((cells, i) => ({
  id: i + 1,
  code: text(value(cells[0])),
  name: text(value(cells[1])),
  parent_expr: value(cells[2]),
  sort_order: num(value(cells[3])),
  parent_id: null,
}));
const classByCode = by(equipmentClasses, (c) => c.code);
exprTables.set('equipment_class', (code) => lookup(classByCode, code, 'класс техники').id);
for (const cls of equipmentClasses) {
  cls.parent_id = cls.parent_expr === null ? null : resolveExpr(cls.parent_expr.expr, 'класс техники');
  delete cls.parent_expr;
}
const classById = by(equipmentClasses, (c) => c.id);


const families = tableRows('family').map((cells, i) => ({
  id: i + 1,
  name: text(value(cells[0])),
  class_id: lookup(classByCode, value(cells[1]), 'класс семейства').id,
  country_id: lookup(countryByCode, value(cells[2]), 'страна семейства'),
  description: text(value(cells[3])),
}));
const familyByName = by(families, (f) => f.name);
const familyById = by(families, (f) => f.id);


const propellants = tableRows('propellant').map((cells, i) => ({
  id: i + 1,
  name: text(value(cells[0])),
  kind: text(value(cells[1])),
  formula: text(value(cells[2])),
}));
const propellantByName = by(propellants, (p) => p.name);
const propellantById = by(propellants, (p) => p.id);


const launchSites = tableRows('launch_site').map((cells, i) => ({
  id: i + 1,
  name: text(value(cells[0])),
  country_id: lookup(countryByCode, value(cells[1]), 'страна космодрома'),
  location: text(value(cells[2])),
  first_launch_year: num(value(cells[3])),
}));
const siteByName = by(launchSites, (s) => s.name);
const siteById = by(launchSites, (s) => s.id);


const eventTypes = tableRows('event_type').map((cells, i) => ({
  id: i + 1,
  code: text(value(cells[0])),
  name: text(value(cells[1])),
}));
const eventTypeByCode = by(eventTypes, (t) => t.code);
const sourceTypes = tableRows('source_type').map((cells, i) => ({
  id: i + 1,
  code: text(value(cells[0])),
  name: text(value(cells[1])),
}));
const sourceTypeByCode = by(sourceTypes, (t) => t.code);
exprTables.set('source_type', (code) => lookup(sourceTypeByCode, code, 'тип источника').id);


const sourceRows = tableRows('source');
const sources = sourceRows.map((cells, i) => ({
  id: i + 1,
  source_type_id: value(cells[0]) === null ? null : resolveExpr(value(cells[0]).expr, 'тип источника'),
  title: text(value(cells[1])),
  authors: text(value(cells[2])),
  publisher: text(value(cells[3])),
  year: num(value(cells[4])),
  url: text(value(cells[5])),
  isbn: text(value(cells[6])),
  accessed_on: text(value(cells[7])),
  note: null,
}));
const sourceByTitle = by(sources, (s) => s.title);
const sourceById = by(sources, (s) => s.id);


const roles = tableRows('role').map((cells, i) => ({
  id: i + 1,
  code: text(value(cells[0])),
  name: text(value(cells[1])),
  description: text(value(cells[2])),
}));
const roleByCode = by(roles, (r) => r.code);
exprTables.set('role', (code) => lookup(roleByCode, code, 'роль').id);


const publishMatch = /WHERE\s+p\.name\s+IN\s*\(([\s\S]*?)\)\s*ORDER\s+BY/i.exec(sql);
if (!publishMatch) throw new Error('Не найден список публикуемых карточек');
const publishedNames = new Set(
  [...publishMatch[1].matchAll(/'((?:[^']|'')*)'/g)].map((m) => m[1].replace(/''/g, "'")),
);


const products = tableRows('product').map((cells, i) => {
  const name = text(value(cells[0]));
  const familyName = text(value(cells[2]));
  return {
    id: i + 1,
    name,
    class_id: lookup(classByCode, value(cells[1]), 'класс изделия').id,
    family_id: familyName === null ? null : lookup(familyByName, familyName, 'семейство изделия').id,
    country_id: lookup(countryByCode, value(cells[3]), 'страна изделия'),
    status: text(value(cells[4])),
    developer_org_id: lookup(orgByShort, value(cells[5]), 'разработчик').id,
    manufacturer_org_id: lookup(orgByShort, value(cells[6]), 'изготовитель').id,
    design_start_year: num(value(cells[7])),
    first_launch_year: num(value(cells[8])),
    service_start_year: num(value(cells[9])),
    service_end_year: num(value(cells[10])),
    description: text(value(cells[11])),
    is_published: publishedNames.has(name),
  };
});
const productByName = by(products, (p) => p.name);
const productById = by(products, (p) => p.id);
const productId = (nameCell) => lookup(productByName, nameCell, 'изделие').id;


const launchers = tableRows('launcher').map((cells) => ({
  product_id: productId(value(cells[0])),
  launch_mass_t: num(value(cells[1])),
  length_m: num(value(cells[2])),
  diameter_m: num(value(cells[3])),
  stages_count: num(value(cells[4])),
  payload_leo_t: num(value(cells[5])),
  payload_geo_t: num(value(cells[6])),
  payload_sso_t: null,
}));
const launcherByProduct = by(launchers, (l) => l.product_id);

const launcherPropellants = tableRows('launcher_propellant').map((cells) => ({
  product_id: productId(value(cells[0])),
  propellant_id: lookup(propellantByName, value(cells[1]), 'топливо').id,
  role: text(value(cells[2])),
}));


const spacecraft = tableRows('spacecraft').map((cells) => ({
  product_id: productId(value(cells[0])),
  purpose: text(value(cells[1])),
  orbit_type: text(value(cells[2])),
  mass_dry_kg: num(value(cells[3])),
  mass_max_kg: num(value(cells[4])),
  crew_capacity: num(value(cells[5])),
  power_w: num(value(cells[6])),
  lifetime_years: num(value(cells[7])),
}));
const spacecraftByProduct = by(spacecraft, (s) => s.product_id);


const engines = tableRows('engine').map((cells) => ({
  product_id: productId(value(cells[0])),
  thrust_vacuum_kn: num(value(cells[1])),
  thrust_sea_kn: num(value(cells[2])),
  isp_vacuum_s: num(value(cells[3])),
  isp_sea_s: num(value(cells[4])),
  chamber_pressure_mpa: num(value(cells[5])),
  engine_mass_kg: num(value(cells[6])),
}));
const engineByProduct = by(engines, (e) => e.product_id);


const upperStages = tableRows('upper_stage').map((cells) => ({
  product_id: productId(value(cells[0])),
  propellant_mass_kg: num(value(cells[1])),
  thrust_kn: num(value(cells[2])),
  restarts: num(value(cells[3])),
  engine_product_id: value(cells[4]) === null ? null : productId(value(cells[4])),
}));
const upperStageByProduct = by(upperStages, (u) => u.product_id);

const enginePropellants = tableRows('engine_propellant').map((cells) => ({
  engine_product_id: productId(value(cells[0])),
  propellant_id: lookup(propellantByName, value(cells[1]), 'топливо двигателя').id,
  role: text(value(cells[2])),
}));


const stageRows = tableRows('stage');
const stages = stageRows.map((cells, i) => ({
  id: i + 1,
  product_id: productId(value(cells[0])),
  stage_no: num(value(cells[1])),
  stage_type: text(value(cells[2])),
  name: text(value(cells[3])),
  dry_mass_kg: num(value(cells[4])),
  propellant_mass_kg: num(value(cells[5])),
}));
const stageByKey = by(stages, (s) => `${s.product_id}:${s.stage_no}`);

const stageEngines = tableRows('stage_engine').map((cells) => {
  const product = productId(value(cells[0]));
  const stageNo = num(value(cells[1]));
  const stage = lookup(stageByKey, `${product}:${stageNo}`, 'ступень');
  return {
    stage_id: stage.id,
    engine_product_id: productId(value(cells[2])),
    engine_count: num(value(cells[3])),
  };
});


const productAliases = tableRows('product_alias').map((cells) => ({
  product_id: productId(value(cells[0])),
  alias: text(value(cells[1])),
  alias_type: text(value(cells[2])),
}));


const productDesigners = tableRows('product_designer').map((cells) => ({
  product_id: productId(value(cells[0])),
  person_id: lookup(personByLast, value(cells[1]), 'персоналия').id,
  designer_role: text(value(cells[2])),
}));


const productLinks = tableRows('product_link').map((cells) => ({
  product_id: productId(value(cells[0])),
  related_product_id: productId(value(cells[1])),
  relation_type: text(value(cells[2])),
  note: text(value(cells[3])),
}));


const productSources = tableRows('product_source').map((cells) => ({
  product_id: productId(value(cells[0])),
  source_id: lookup(sourceByTitle, value(cells[1]), 'источник').id,
  page_ref: text(value(cells[2])),
  verified_on: text(value(cells[3])),
}));


const launches = tableRows('launch').map((cells, i) => ({
  id: i + 1,
  launch_date: text(value(cells[0])),
  launcher_id: productId(value(cells[1])),
  payload_id: value(cells[2]) === null ? null : productId(value(cells[2])),
  payload_designation: text(value(cells[3])),
  site_id: lookup(siteByName, value(cells[4]), 'космодром').id,
  result: text(value(cells[5])),
  orbit: text(value(cells[6])),
  is_manned: Boolean(value(cells[7])),
  note: text(value(cells[8])),
}));


const events = tableRows('event').map((cells, i) => ({
  id: i + 1,
  event_date: text(value(cells[0])),
  event_type_id: lookup(eventTypeByCode, value(cells[1]), 'тип события').id,
  title: text(value(cells[2])),
  description: text(value(cells[3])),
  product_id: value(cells[4]) === null ? null : productId(value(cells[4])),
  site_id: value(cells[5]) === null ? null : lookup(siteByName, value(cells[5]), 'космодром').id,
  source_id: value(cells[6]) === null ? null : lookup(sourceByTitle, value(cells[6]), 'источник').id,
}));


const users = [];
for (const cells of tableRows('app_user')) {
  const login = text(value(cells[0]));
  const roleId = resolveExpr(value(cells[4]).expr, 'роль');
  users.push({
    id: users.length + 1,
    login,
    email: text(value(cells[1])),
    display_name: text(value(cells[3])),
    role_id: roleId,
    is_active: true,
    created_at: '2025-03-01',
  });
}
const userByLogin = by(users, (u) => u.login);


const collections = tableRows('collection').map((cells, i) => ({
  id: i + 1,
  user_id: lookup(userByLogin, value(cells[0]), 'пользователь').id,
  title: text(value(cells[1])),
  description: text(value(cells[2])),
  is_public: Boolean(value(cells[3])),
}));
const collectionByTitle = by(collections, (c) => c.title);

const collectionItems = tableRows('collection_item').map((cells) => ({
  collection_id: lookup(collectionByTitle, value(cells[0]), 'подборка').id,
  product_id: productId(value(cells[1])),
  position: num(value(cells[2])),
  note: text(value(cells[3])),
}));
const favorites = tableRows('favorite').map((cells) => ({
  user_id: lookup(userByLogin, value(cells[0]), 'пользователь').id,
  product_id: productId(value(cells[1])),
}));



const clean = (items) => items.map((item) => ({ ...item }));

const seed = {
  meta: {
    generated_from: 'docs/sql/04_seed.sql',
    generated_at: new Date().toISOString().slice(0, 10),
    source_version: '1.0',
  },
  countries: clean(countries),
  organizations: clean(organizations),
  persons: clean(persons),
  equipment_classes: clean(equipmentClasses),
  families: clean(families),
  propellants: clean(propellants),
  launch_sites: clean(launchSites),
  event_types: clean(eventTypes),
  source_types: clean(sourceTypes),
  sources: clean(sources),
  roles: clean(roles),
  users: clean(users),
  products: clean(products),
  launchers: clean(launchers),
  launcher_propellants: clean(launcherPropellants),
  spacecraft: clean(spacecraft),
  engines: clean(engines),
  upper_stages: clean(upperStages),
  engine_propellants: clean(enginePropellants),
  stages: clean(stages),
  stage_engines: clean(stageEngines),
  product_aliases: clean(productAliases),
  product_designers: clean(productDesigners),
  product_links: clean(productLinks),
  product_sources: clean(productSources),
  launches: clean(launches),
  events: clean(events),
  collections: clean(collections),
  collection_items: clean(collectionItems),
  favorites: clean(favorites),
};


seed.maps = {
  class_by_code: Object.fromEntries(equipmentClasses.map((c) => [c.code, c.id])),
  class_by_id: Object.fromEntries(equipmentClasses.map((c) => [String(c.id), { code: c.code, name: c.name, parent_id: c.parent_id }])),
  organization_by_id: Object.fromEntries(
    organizations.map((o) => [String(o.id), { id: o.id, name: o.name, short_name: o.short_name, org_type: o.org_type }]),
  ),
  source_by_id: Object.fromEntries(sources.map((s) => [String(s.id), { id: s.id, title: s.title, url: s.url }])),
  person_by_id: Object.fromEntries(persons.map((p) => [String(p.id), { id: p.id, full_name: [p.last_name, p.first_name, p.patronymic].filter(Boolean).join(' ') }])),
  role_by_id: Object.fromEntries(roles.map((r) => [String(r.id), { code: r.code, name: r.name }])),
  user_by_id: Object.fromEntries(users.map((u) => [String(u.id), { id: u.id, login: u.login, display_name: u.display_name, role_id: u.role_id }])),
  propellant_by_id: Object.fromEntries(propellants.map((p) => [String(p.id), { id: p.id, name: p.name, kind: p.kind }])),
  site_by_id: Object.fromEntries(launchSites.map((s) => [String(s.id), { id: s.id, name: s.name }])),
  event_type_by_id: Object.fromEntries(eventTypes.map((t) => [String(t.id), { code: t.code, name: t.name }])),
  source_type_by_id: Object.fromEntries(sourceTypes.map((t) => [String(t.id), { code: t.code, name: t.name }])),
  country_by_id: Object.fromEntries(countries.map((c) => [String(c.id), { id: c.id, code: c.code, name: c.name }])),
  family_by_id: Object.fromEntries(families.map((f) => [String(f.id), { id: f.id, name: f.name }])),
};

const expected = {
  products: 48,
  launchers: 18,
  stages: 49,
  launches: 16,
  events: 9,
  sources: 11,
  organizations: 15,
  persons: 8,
  families: 31,
  propellants: 5,
  launch_sites: 5,
  equipment_classes: 6,
  countries: 4,
  roles: 4,
  users: 6,
  collections: 5,
};

const mismatches = Object.entries(expected).filter(([key, count]) => seed[key].length !== count);
if (mismatches.length > 0) {
  console.error('Неожиданное количество записей:', mismatches.map(([k, n]) => `${k}: ${seed[k].length} (ожидалось ${n})`).join(', '));
  process.exitCode = 1;
}

const published = products.filter((p) => p.is_published).length;
console.log(`Разобрано: ${products.length} изделий, опубликовано ${published}; ` +
  `${launchers.length} носителей, ${stages.length} ступеней, ${launches.length} пусков, ` +
  `${events.length} событий, ${sources.length} источников, ${organizations.length} организаций, ${persons.length} персоналий.`);

const outPath = resolve(root, 'mock/seed.json');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
console.log(`Записано: ${outPath}`);
