/**
 * Strips directory components and unsafe characters so a filename can never
 * escape the photos directory or resolve to `.` / `..`.
 */
export function sanitizeFilename(filename: string): string {
  const base = (filename.split(/[\\/]/).pop() ?? '').trim();
  const cleaned = base
    .replace(/\.\.+/g, '.')
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .trim();
  if (!cleaned || /^\.+$/.test(cleaned)) {
    return '';
  }
  return cleaned;
}
