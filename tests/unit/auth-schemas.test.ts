import { describe, expect, it } from 'vitest';

import {
  changePasswordSchema,
  emailSchema,
  loginSchema,
  passwordSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/lib/auth/schemas';

describe('emailSchema', () => {
  it('normalise la casse et les espaces', () => {
    expect(emailSchema.parse('  Lea@Example.COM ')).toBe('lea@example.com');
  });

  it.each(['', 'lea@', 'lea@example', 'lea moreau@example.com', undefined])(
    'refuse %s',
    (value) => {
      expect(emailSchema.safeParse(value).success).toBe(false);
    },
  );
});

describe('passwordSchema', () => {
  it.each([
    ['court1', false],
    ['motdepassesanschiffre', false],
    ['1234567890123', false],
    ['motpasse1', false],
    ['motdpasse1', true],
  ])('%s -> %s', (value, expected) => {
    expect(passwordSchema.safeParse(value).success).toBe(expected);
  });
});

describe('registerSchema', () => {
  const valid = { name: ' Léa ', email: 'A@B.fr', password: 'motdepasse1' };

  it('normalise le nom et l adresse', () => {
    expect(registerSchema.parse(valid)).toEqual({ ...valid, name: 'Léa', email: 'a@b.fr' });
  });

  it.each(['   ', 'x'.repeat(121)])('refuse le nom %j', (name) => {
    expect(registerSchema.safeParse({ ...valid, name }).success).toBe(false);
  });
});

describe('mot de passe des autres formulaires', () => {
  it.each([
    ['aaaaaaaaaa', false],
    ['motdepasse1', true],
  ])('%s -> %s', (password, expected) => {
    const token = 'a'.repeat(32);
    expect(resetPasswordSchema.safeParse({ token, password }).success).toBe(expected);
    expect(changePasswordSchema.safeParse({ current: 'x', next: password }).success).toBe(expected);
  });

  it('refuse un jeton de mauvaise longueur', () => {
    const input = { token: 'a'.repeat(31), password: 'motdepasse1' };
    expect(resetPasswordSchema.safeParse(input).success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('accepte un mot de passe faible pour la connexion', () => {
    expect(loginSchema.safeParse({ email: 'a@b.fr', password: 'x' }).success).toBe(true);
  });
});
