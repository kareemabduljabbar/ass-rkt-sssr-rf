import type { Characteristic, CompareItem } from '@/api/types';
import { csvCell } from './csv';
import { formatNumber, formatWithUnit, MISSING, NOT_APPLICABLE } from './format';

const GROUP_ORDER = [
  'Ракета-носитель',
  'Космический аппарат',
  'Разгонный блок',
  'Жидкостный ракетный двигатель',
];

const KEY_ORDER = [
  'launch_mass_t',
  'length_m',
  'diameter_m',
  'stages_count',
  'payload_leo_t',
  'payload_geo_t',
  'payload_sso_t',
  'launcher_propellants',
  'purpose',
  'orbit_type',
  'mass_dry_kg',
  'mass_max_kg',
  'crew_capacity',
  'power_w',
  'lifetime_years',
  'propellant_mass_kg',
  'thrust_kn',
  'restarts',
  'engine',
  'thrust_vacuum_kn',
  'thrust_sea_kn',
  'isp_vacuum_s',
  'isp_sea_s',
  'chamber_pressure_mpa',
  'engine_mass_kg',
  'engine_propellants',
];

export interface CompareCell {

  text: string;

  rawText: string;
  applicable: boolean;
  missing: boolean;
}

export interface CompareRow {
  key: string;
  group: string;
  label: string;
  unit: string | null;
  cells: CompareCell[];
  differs: boolean;
}

function displayCharacteristic(characteristic: Characteristic): string {
  return formatWithUnit(characteristic.value, characteristic.unit);
}

function rawCharacteristic(characteristic: Characteristic): string {
  if (typeof characteristic.value === 'number') return formatNumber(characteristic.value);
  return characteristic.value ?? MISSING;
}


export function buildCompareRows(items: CompareItem[]): CompareRow[] {
  const meta = new Map<string, { group: string; label: string; unit: string | null; order: number }>();
  let insertion = 0;
  for (const item of items) {
    for (const characteristic of item.characteristics) {
      if (!meta.has(characteristic.key)) {
        meta.set(characteristic.key, {
          group: characteristic.group,
          label: characteristic.label,
          unit: characteristic.unit,
          order: insertion++,
        });
      }
    }
  }
  const groupRank = (group: string): number => {
    const index = GROUP_ORDER.indexOf(group);
    return index === -1 ? GROUP_ORDER.length : index;
  };
  const keyRank = (key: string): number => {
    const index = KEY_ORDER.indexOf(key);
    return index === -1 ? KEY_ORDER.length : index;
  };
  const keys = [...meta.keys()].sort((a, b) => {
    const ma = meta.get(a)!;
    const mb = meta.get(b)!;
    return (
      groupRank(ma.group) - groupRank(mb.group) ||
      keyRank(a) - keyRank(b) ||
      ma.order - mb.order
    );
  });

  return keys.map((key) => {
    const definition = meta.get(key)!;
    const cells = items.map<CompareCell>((item) => {
      const characteristic = item.characteristics.find((c) => c.key === key);
      if (!characteristic) {
        return { text: NOT_APPLICABLE, rawText: NOT_APPLICABLE, applicable: false, missing: false };
      }
      if (characteristic.value === null || characteristic.value === '') {
        return { text: MISSING, rawText: MISSING, applicable: true, missing: true };
      }
      return {
        text: displayCharacteristic(characteristic),
        rawText: rawCharacteristic(characteristic),
        applicable: true,
        missing: false,
      };
    });
    return {
      key,
      group: definition.group,
      label: definition.label,
      unit: definition.unit,
      cells,
      differs: new Set(cells.map((cell) => cell.text)).size > 1,
    };
  });
}

export interface ExtremeValue {
  value: number;
  names: string[];
}

export interface CompareSummaryData {
  maxLaunchMass: ExtremeValue | null;
  minLaunchMass: ExtremeValue | null;
  maxPayloadLeo: ExtremeValue | null;
  commonClass: { text: string; matches: boolean };
  commonPropellants: { text: string; state: 'common' | 'differs' | 'no_data' };
}

function numericCharacteristic(item: CompareItem, key: string): number | null {
  const value = item.characteristics.find((c) => c.key === key)?.value;
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function extreme(items: CompareItem[], key: string, mode: 'min' | 'max'): ExtremeValue | null {
  const values = items
    .map((item) => ({ item, value: numericCharacteristic(item, key) }))
    .filter((entry): entry is { item: CompareItem; value: number } => entry.value !== null);
  if (values.length === 0) return null;
  const target = mode === 'max'
    ? Math.max(...values.map((entry) => entry.value))
    : Math.min(...values.map((entry) => entry.value));
  return {
    value: target,
    names: values.filter((entry) => entry.value === target).map((entry) => entry.item.name),
  };
}

export function summarizeCompare(items: CompareItem[]): CompareSummaryData {
  const classNames = new Set(items.map((item) => item.class_name));
  const commonClass = classNames.size === 1
    ? { text: items[0]?.class_name ?? MISSING, matches: true }
    : { text: 'различается', matches: false };

  let commonPropellants: CompareSummaryData['commonPropellants'];
  if (items.some((item) => item.propellant_names.length === 0)) {
    commonPropellants = { text: MISSING, state: 'no_data' };
  } else {
    const intersection = items.reduce<string[]>(
      (acc, item) => acc.filter((name) => item.propellant_names.includes(name)),
      items[0]?.propellant_names ?? [],
    );
    commonPropellants = intersection.length > 0
      ? { text: intersection.join(', '), state: 'common' }
      : { text: 'не совпадает', state: 'differs' };
  }

  return {
    maxLaunchMass: extreme(items, 'launch_mass_t', 'max'),
    minLaunchMass: extreme(items, 'launch_mass_t', 'min'),
    maxPayloadLeo: extreme(items, 'payload_leo_t', 'max'),
    commonClass,
    commonPropellants,
  };
}


export function buildCompareCsv(items: CompareItem[]): string {
  const rows = buildCompareRows(items);
  const header = [
    'Раздел',
    'Характеристика',
    'Единица измерения',
    ...items.map((item) => {
      const index = item.indices.length > 0 ? ` [${item.indices.join(', ')}]` : '';
      const year = item.first_launch_year !== null ? `, ${item.first_launch_year}` : '';
      return `${item.name}${index}${year}`;
    }),
  ];
  const lines = [header.map(csvCell).join(';')];
  for (const row of rows) {
    lines.push(
      [
        csvCell(row.group),
        csvCell(row.label),
        csvCell(row.unit ?? ''),
        ...row.cells.map((cell) => csvCell(cell.rawText)),
      ].join(';'),
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}
