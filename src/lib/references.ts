export const REFERENCE_TABS = [
  {
    type: 'organizations',
    label: 'Организации',
    singular: 'Организация',
    searchPlaceholder: 'Краткое или полное наименование, город',
  },
  {
    type: 'persons',
    label: 'Персоналии',
    singular: 'Персоналия',
    searchPlaceholder: 'Фамилия, имя, отчество',
  },
  {
    type: 'equipment-classes',
    label: 'Типы техники',
    singular: 'Класс техники',
    searchPlaceholder: 'Название или код класса',
  },
  {
    type: 'sources',
    label: 'Источники',
    singular: 'Источник',
    searchPlaceholder: 'Название, автор, издательство, ISBN',
  },
] as const;

export type ReferenceTabType = (typeof REFERENCE_TABS)[number]['type'];

export function isReferenceTabType(value: string | undefined): value is ReferenceTabType {
  return REFERENCE_TABS.some((tab) => tab.type === value);
}

export function referenceTab(type: ReferenceTabType): (typeof REFERENCE_TABS)[number] {
  return REFERENCE_TABS.find((tab) => tab.type === type) ?? REFERENCE_TABS[0];
}

export function referencesPath(type: ReferenceTabType): string {
  return `/references/${type}`;
}
