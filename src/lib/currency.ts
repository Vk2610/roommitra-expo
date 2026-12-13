export function formatINR(amount: number): string {
  return '₹' + Math.round(amount || 0).toLocaleString('en-IN');
}

export function formatVacancy(count: number): string {
  const n = Number(count) || 1;
  return n === 1 ? '1 Person Vacant' : `${n} People Vacant`;
}

export function formatVacancyShort(count: number): string {
  const n = Number(count) || 1;
  return `${n} Vacant`;
}