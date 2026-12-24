import { describe, expect, it } from 'vitest'
import { OnboardingSchema } from '@/schemas/students/onboarding'

describe('OnboardingSchema', () => {
  it('validates a correct payload with numeric telegramId', () => {
    const result = OnboardingSchema.safeParse({
      code: 'K7QM2XRT',
      telegramId: 12345678,
    })

    expect(result.success).toBe(true)
  })

  it('validates a correct payload with string telegramId and confirm', () => {
    const result = OnboardingSchema.safeParse({
      code: 'K7QM2XRT',
      telegramId: '12345678',
      confirm: true,
    })

    expect(result.success).toBe(true)
  })

  it('rejects when code is empty', () => {
    const result = OnboardingSchema.safeParse({
      code: '',
      telegramId: 12345678,
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.code).toBeDefined()
    }
  })

  it('rejects when telegramId is missing', () => {
    const result = OnboardingSchema.safeParse({
      code: 'K7QM2XRT',
    })

    expect(result.success).toBe(false)
  })

  it('rejects when telegramId is neither string nor number', () => {
    const result = OnboardingSchema.safeParse({
      code: 'K7QM2XRT',
      telegramId: true,
    })

    expect(result.success).toBe(false)
  })
})
