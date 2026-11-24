import { describe, expect, it } from 'vitest';

import { DEFAULT_PATH, safeNextPath } from '@/lib/auth/next-path';

describe('safeNextPath', () => {
  it('garde un chemin du site', () => {
    expect(safeNextPath('/admin/newsletter/issues/abc/edit')).toBe(
      '/admin/newsletter/issues/abc/edit',
    );
  });

  it.each([
    undefined,
    '',
    'dashboard',
    'https://pirate.test',
    '//pirate.test',
    '/\\pirate.test',
    'javascript:alert(1)',
    ['/admin', '/account'],
  ])('retombe sur le tableau de bord pour %j', (value) => {
    expect(safeNextPath(value)).toBe(DEFAULT_PATH);
  });
});
