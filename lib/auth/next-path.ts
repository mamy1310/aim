export const DEFAULT_PATH = '/dashboard';

// Only a path of this site: '//host' and '/\\host' would leave it.
export function safeNextPath(value: unknown): string {
  return typeof value === 'string' && /^\/(?![/\\])/.test(value) ? value : DEFAULT_PATH;
}
