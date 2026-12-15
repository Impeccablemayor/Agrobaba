/** Comma-separated categories string -> trimmed non-empty labels. */
export function splitCategories(csv: string | null | undefined): string[] {
  if (!csv) return [];
  return csv.split(',').map((s) => s.trim()).filter(Boolean);
}
