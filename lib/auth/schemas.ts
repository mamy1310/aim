// zod/mini: these schemas also run in the browser. The full build weighs 390 kB there, and its
// objects probe `new Function`, which the CSP forbids.
import * as z from 'zod/mini';

const PASSWORD_MIN_LENGTH = 10;

export const emailSchema = z.string().check(z.trim(), z.toLowerCase(), z.email());

export const passwordSchema = z.string().check(
  z.minLength(PASSWORD_MIN_LENGTH),
  z.refine((value) => /[a-zA-Z]/.test(value) && /\d/.test(value)),
);

const nameSchema = z.string().check(z.trim(), z.minLength(1), z.maxLength(120));
const requiredSchema = z.string().check(z.minLength(1));

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: requiredSchema,
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  token: z.string().check(z.length(32)),
  password: passwordSchema,
});

export const profileSchema = z.object({
  name: nameSchema,
  email: emailSchema,
});

export const changePasswordSchema = z.object({
  current: requiredSchema,
  next: passwordSchema,
});
