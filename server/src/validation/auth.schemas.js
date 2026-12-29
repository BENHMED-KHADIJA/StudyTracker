import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Username is required').max(100, 'Username is too long'),
  email: z.string().trim().toLowerCase().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128, 'Password is too long'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const verifyEmailSchema = z.union([
  z.object({
    token: z.string().trim().min(1, 'Verification token is required'),
  }),
  z.object({
    email: z.string().trim().toLowerCase().min(1, 'Email is required').email('Enter a valid email address'),
    code: z.string().transform((v) => v.replace(/\s+/g, '')).pipe(
      z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code')
    ),
  }),
]);

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Email is required').email('Enter a valid email address'),
});

export function validateBody(schema, body, res, fallbackMessage) {
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) {
    const first = parsed.error.issues?.[0]?.message || fallbackMessage || 'Invalid request body';
    const errors = parsed.error.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message,
    }));
    res.status(400).json({ message: first, errors });
    return null;
  }
  return parsed.data;
}
