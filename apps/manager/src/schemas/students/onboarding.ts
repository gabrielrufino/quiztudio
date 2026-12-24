import { z } from 'zod'

export const OnboardingSchema = z.object({
  code: z.string().min(1, 'code is required'),
  telegramId: z.union([z.number(), z.string()]),
  confirm: z.boolean().optional(),
})

export type OnboardingInput = z.infer<typeof OnboardingSchema>
