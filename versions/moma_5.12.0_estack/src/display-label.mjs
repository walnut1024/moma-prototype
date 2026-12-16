// Keep identifiers and paths intact for values, searches and copy actions.
export function displayLabel(name, detail, english = false) {
  if (detail == null || detail === '') return String(name ?? '');
  if (name == null || name === '') return String(detail);
  return english ? `${name} (${detail})` : `${name}（${detail}）`;
}
