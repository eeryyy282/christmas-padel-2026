import { z } from 'zod';
import { id as copy } from '@/i18n/id';

export const adminSignInSchema = z.object({
  email: z.string().trim().min(1, copy.validation.requiredText).email(copy.validation.invalidEmail),
  password: z.string().min(6, copy.validation.passwordMinLength),
});

export type AdminSignInInput = z.infer<typeof adminSignInSchema>;
