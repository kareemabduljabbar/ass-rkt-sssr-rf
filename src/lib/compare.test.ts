import { describe, expect, it } from 'vitest';
import type { CompareItem } from '@/api/types';
import { buildCompareCsv, buildCompareRows, summarizeCompare } from './compare';

function item(partial: Partial<CompareItem> & Pick<CompareItem, 'id' | 'name'>): CompareItem {
  return {
    class_code: 'RN',
    class_name: 'Ракеты-носители',
    indices: [],
    first_launch_year: null,
    propellant_names: [],
    characteristics: [],
    cover: null,
    ...partial,
  };
}

const rocketA = item({
  id: 1,
  name: 'А',
  indices: ['8К71'],
  first_launch_year: 1957,
  propellant_names: ['керосин', 'жидкий кислород'],
  characteristics: [
    { key: 'launch_mass_t', group: 'Ракета-носитель', label: 'Стартовая масса', unit: 'т', value: 267 },
    { key: 'payload_leo_t', group: 'Ракета-носитель', label: 'Полезная нагрузка на НОО', unit: 'т', value: 1.3 },
    { key: 'length_m', group: 'Ракета-носитель', label: 'Длина', unit: 'м', value: null },
    { key: 'stages_count', group: 'Ракета-носитель', label: 'Число ступеней', unit: null, value: 2 },
    { key: 'launcher_propellants', group: 'Ракета-носитель', label: 'Компоненты топлива', unit: null, value: 'керосин — горючее; жидкий кислород — окислитель' },
  ],
});

const rocketB = item({
  id: 2,
  name: 'Б',
  indices: [],
  first_launch_year: 2006,
  propellant_names: ['керосин'],
  characteristics: [
    { key: 'launch_mass_t', group: 'Ракета-носитель', label: 'Стартовая масса', unit: 'т', value: 313 },
    { key: 'payload_leo_t', group: 'Ракета-носитель', label: 'Полезная нагрузка на НОО', unit: 'т', value: 8.2 },
    { key: 'length_m', group: 'Ракета-носитель', label: 'Длина', unit: 'м', value: 46.3 },
    { key: 'stages_count', group: 'Ракета-носитель', label: 'Число ступеней', unit: null, value: 2 },
    { key: 'launcher_propellants', group: 'Ракета-носитель', label: 'Компоненты топлива', unit: null, value: 'керосин — горючее' },
  ],
});

const upperStage = item({
  id: 3,
  name: 'В',
  class_code: 'RB',
  class_name: 'Разгонные блоки',
  characteristics: [
    { key: 'thrust_kn', group: 'Разгонный блок', label: 'Тяга', unit: 'кН', value: 19.6 },
  ],
});

describe('Сравнение изделий', () => {
  it('объединяет характеристики, помечает различия, «нет данных» и неприменимость', () => {
    const rows = buildCompareRows([rocketA, rocketB, upperStage]);
    const mass = rows.find((row) => row.key === 'launch_mass_t');
    expect(mass?.differs).toBe(true);
    expect(mass?.cells.map((cell) => cell.text)).toEqual(['267 т', '313 т', '—']);
    expect(mass?.cells[2]?.applicable).toBe(false);

    const length = rows.find((row) => row.key === 'length_m');
    expect(length?.cells.map((cell) => cell.text)).toEqual(['нет данных', '46,3 м', '—']);
    expect(length?.cells[0]?.missing).toBe(true);
    expect(length?.differs).toBe(true);

    const stages = rows.find((row) => row.key === 'stages_count');
    expect(stages?.differs).toBe(true);
    expect(stages?.cells.map((cell) => cell.text)).toEqual(['2', '2', '—']);

    const groups = rows.map((row) => row.group);
    expect(groups.indexOf('Ракета-носитель')).toBeLessThan(groups.indexOf('Разгонный блок'));
  });

  it('не выделяет совпадающие значения', () => {
    const rows = buildCompareRows([rocketA, rocketB]);
    const stages = rows.find((row) => row.key === 'stages_count');
    expect(stages?.differs).toBe(false);
    const mass = rows.find((row) => row.key === 'launch_mass_t');
    expect(mass?.differs).toBe(true);
  });

  it('отмечает лучшее значение: для нагрузки и тяги — большее, для масс конструкций — меньшее', () => {
    const rows = buildCompareRows([rocketA, rocketB]);
    const payload = rows.find((row) => row.key === 'payload_leo_t');
    expect(payload?.bestIndices).toEqual([1]);
    const mass = rows.find((row) => row.key === 'launch_mass_t');
    expect(mass?.bestIndices).toEqual([1]);
    const stages = rows.find((row) => row.key === 'stages_count');
    expect(stages?.bestIndices).toEqual([]);
    const text = rows.find((row) => row.key === 'launcher_propellants');
    expect(text?.bestIndices).toEqual([]);

    const craftA = item({
      id: 4,
      name: 'Г',
      class_code: 'KA',
      class_name: 'Космические корабли',
      characteristics: [
        { key: 'mass_dry_kg', group: 'Космический аппарат', label: 'Сухая масса', unit: 'кг', value: 7000 },
      ],
    });
    const craftB = item({
      id: 5,
      name: 'Д',
      class_code: 'KA',
      class_name: 'Космические корабли',
      characteristics: [
        { key: 'mass_dry_kg', group: 'Космический аппарат', label: 'Сухая масса', unit: 'кг', value: 5000 },
      ],
    });
    const dryRows = buildCompareRows([craftA, craftB]);
    expect(dryRows.find((row) => row.key === 'mass_dry_kg')?.bestIndices).toEqual([1]);
  });

  it('считает автоматические итоги: массы, нагрузку, тип техники и топливо', () => {
    const twoRockets = summarizeCompare([rocketA, rocketB]);
    expect(twoRockets.maxLaunchMass).toEqual({ value: 313, names: ['Б'] });
    expect(twoRockets.minLaunchMass).toEqual({ value: 267, names: ['А'] });
    expect(twoRockets.maxPayloadLeo).toEqual({ value: 8.2, names: ['Б'] });
    expect(twoRockets.commonClass).toEqual({ text: 'Ракеты-носители', matches: true });
    expect(twoRockets.commonPropellants).toEqual({ text: 'керосин', state: 'common' });

    const withDifferentClass = summarizeCompare([rocketA, rocketB, upperStage]);
    expect(withDifferentClass.commonClass).toEqual({ text: 'различается', matches: false });
    expect(withDifferentClass.commonPropellants.state).toBe('no_data');

    const differentFuel = summarizeCompare([
      { ...rocketA, propellant_names: ['керосин'] },
      { ...rocketB, propellant_names: ['НДМГ'] },
    ]);
    expect(differentFuel.commonPropellants).toEqual({ text: 'не совпадает', state: 'differs' });

    const noLaunchers = summarizeCompare([upperStage]);
    expect(noLaunchers.maxLaunchMass).toBeNull();
  });

  it('формирует CSV с заголовками, разделителем ; и явными пропусками', () => {
    const csv = buildCompareCsv([rocketA, rocketB]);
    const lines = csv.split('\r\n').filter(Boolean);
    expect(lines[0]).toBe(
      'Раздел;Характеристика;Единица измерения;А [8К71], 1957;Б, 2006',
    );
    expect(lines.some((line) => line.startsWith('Ракета-носитель;Стартовая масса;т;267;313'))).toBe(true);
    expect(lines.some((line) => line.startsWith('Ракета-носитель;Длина;м;нет данных;46,3'))).toBe(true);
  });
});
