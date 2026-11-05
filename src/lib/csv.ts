export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value).replace(/\r?\n/g, ' ').replace(/"/g, '""');
  return /[;"\n\r]/.test(text) ? `"${text}"` : text;
}
