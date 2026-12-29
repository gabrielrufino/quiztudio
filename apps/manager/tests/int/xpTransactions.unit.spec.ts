import { describe, it, expect, vi } from 'vitest'
import { XPTransactions } from '@/collections/XPTransactions'

describe('XPTransactions collection', () => {
  describe('afterChange hook', () => {
    const afterChangeHook = (XPTransactions.hooks?.afterChange as any)?.[0]

    it('does nothing when operation is not create', async () => {
      const req = { payload: { find: vi.fn(), update: vi.fn() } }
      await afterChangeHook({
        operation: 'update',
        doc: { user: 'learner-1', amount: 10 },
        req,
      })

      expect(req.payload.find).not.toHaveBeenCalled()
      expect(req.payload.update).not.toHaveBeenCalled()
    })

    it('recomputes totalXP after creating a transaction', async () => {
      const payloadMock = {
        find: vi.fn().mockResolvedValue({
          docs: [
            { amount: 10 },
            { amount: 20 },
            { amount: -5 },
          ],
        }),
        update: vi.fn().mockResolvedValue({}),
      }

      await afterChangeHook({
        operation: 'create',
        doc: { user: 'learner-1', amount: 10 },
        req: { payload: payloadMock },
      })

      expect(payloadMock.find).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'xp-transactions',
          where: { user: { equals: 'learner-1' } },
          pagination: false,
          depth: 0,
        }),
      )
      expect(payloadMock.update).toHaveBeenCalledWith(
        expect.objectContaining({
          collection: 'learners',
          id: 'learner-1',
          data: { totalXP: 25 }, // 10 + 20 - 5
        }),
      )
    })

    it('handles user as object reference', async () => {
      const payloadMock = {
        find: vi.fn().mockResolvedValue({
          docs: [{ amount: 30 }],
        }),
        update: vi.fn().mockResolvedValue({}),
      }

      await afterChangeHook({
        operation: 'create',
        doc: { user: { id: 'learner-2' }, amount: 15 },
        req: { payload: payloadMock },
      })

      expect(payloadMock.update).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'learner-2',
          data: { totalXP: 30 },
        }),
      )
    })

    it('skips when learnerId is empty', async () => {
      const payloadMock = {
        find: vi.fn(),
        update: vi.fn(),
      }

      await afterChangeHook({
        operation: 'create',
        doc: { user: '', amount: 10 },
        req: { payload: payloadMock },
      })

      expect(payloadMock.find).not.toHaveBeenCalled()
      expect(payloadMock.update).not.toHaveBeenCalled()
    })

    it('handles non-number amounts gracefully', async () => {
      const payloadMock = {
        find: vi.fn().mockResolvedValue({
          docs: [
            { amount: 10 },
            { amount: null },
            { amount: 'invalid' },
            { amount: 5 },
          ],
        }),
        update: vi.fn().mockResolvedValue({}),
      }

      await afterChangeHook({
        operation: 'create',
        doc: { user: 'learner-1', amount: 10 },
        req: { payload: payloadMock },
      })

      expect(payloadMock.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { totalXP: 15 }, // 10 + 0 + 0 + 5
        }),
      )
    })
  })
})
