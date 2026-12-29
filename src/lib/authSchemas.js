import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
})

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Username is required.').max(100, 'Username is too long.'),
  email: z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128, 'Password is too long.'),
})

export const verifyCodeSchema = z.object({
  email: z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.'),
  code: z.string().transform((v) => v.replace(/\s+/g, '')).pipe(
    z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code from your email.')
  ),
})

export const resendVerificationSchema = z.object({
  email: z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.'),
})

export function firstZodError(zodError) {
  return zodError?.issues?.[0]?.message || 'Please check your input.'
}

export function fieldErrorsFromZod(zodError) {
  const errors = {}
  for (const issue of zodError?.issues || []) {
    const key = issue.path?.[0]
    if (key && !errors[key]) errors[key] = issue.message
  }
  return errors
}
