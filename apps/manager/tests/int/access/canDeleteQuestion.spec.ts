import { describe, expect, it, vi } from 'vitest'
import { canDeleteQuestion } from '@/access/canDeleteQuestion'

const makePayload = (overrides: Partial<{ count: any; findByID: any }> = {}) => ({
  count: vi.fn(overrides.count ?? (async () => ({ totalDocs: 0 }))),
  findByID: vi.fn(
    overrides.findByID ??
      (async () => {
        throw new Error('not found')
      }),
  ),
})

const makeArgs = (user: any, payload: any, id?: string) => ({ req: { user, payload }, id }) as any

describe(canDeleteQuestion.name, () => {
  it('returns false when user is null', async () => {
    const payload = makePayload()
    expect(await canDeleteQuestion(makeArgs(null, payload, 'q1'))).toBe(false)
  })

  it('returns false when user collection is not "users"', async () => {
    const payload = makePayload()
    expect(
      await canDeleteQuestion(makeArgs({ collection: 'students', role: 'admin' }, payload, 'q1')),
    ).toBe(false)
  })

  it('returns false when no id is provided', async () => {
    const payload = makePayload()
    expect(
      await canDeleteQuestion(makeArgs({ collection: 'users', id: 'u1', role: 'admin' }, payload)),
    ).toBe(false)
  })

  it('returns false when answers exist for the question', async () => {
    const payload = makePayload({ count: async () => ({ totalDocs: 1 }) })
    expect(
      await canDeleteQuestion(
        makeArgs({ collection: 'users', id: 'u1', role: 'admin' }, payload, 'q1'),
      ),
    ).toBe(false)
  })

  it('queries answers with the question id', async () => {
    const payload = makePayload({ count: async () => ({ totalDocs: 0 }) })
    await canDeleteQuestion(
      makeArgs({ collection: 'users', id: 'u1', role: 'admin' }, payload, 'q1'),
    )
    expect(payload.count).toHaveBeenCalledWith({
      collection: 'answers',
      where: { question: { equals: 'q1' } },
    })
  })

  describe('when no answers exist', () => {
    it('returns true for admin role', async () => {
      const payload = makePayload()
      expect(
        await canDeleteQuestion(
          makeArgs({ collection: 'users', id: 'u1', role: 'admin' }, payload, 'q1'),
        ),
      ).toBe(true)
    })

    it('returns true for coordinator role', async () => {
      const payload = makePayload()
      expect(
        await canDeleteQuestion(
          makeArgs({ collection: 'users', id: 'u1', role: 'coordinator' }, payload, 'q1'),
        ),
      ).toBe(true)
    })

    it('returns false for non-teacher, non-admin, non-coordinator role', async () => {
      const payload = makePayload()
      expect(
        await canDeleteQuestion(
          makeArgs({ collection: 'users', id: 'u1', role: 'bot' }, payload, 'q1'),
        ),
      ).toBe(false)
    })

    describe('teacher role', () => {
      it('returns true when author matches user id (string)', async () => {
        const payload = makePayload({ findByID: async () => ({ author: 'u1' }) })
        expect(
          await canDeleteQuestion(
            makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
          ),
        ).toBe(true)
      })

      it('returns false when author does not match (string)', async () => {
        const payload = makePayload({ findByID: async () => ({ author: 'u2' }) })
        expect(
          await canDeleteQuestion(
            makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
          ),
        ).toBe(false)
      })

      it('returns true when author is object with matching id', async () => {
        const payload = makePayload({ findByID: async () => ({ author: { id: 'u1' } }) })
        expect(
          await canDeleteQuestion(
            makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
          ),
        ).toBe(true)
      })

      it('returns false when author object id does not match', async () => {
        const payload = makePayload({ findByID: async () => ({ author: { id: 'u2' } }) })
        expect(
          await canDeleteQuestion(
            makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
          ),
        ).toBe(false)
      })

      it('returns false when findByID throws', async () => {
        const payload = makePayload({
          findByID: async () => {
            throw new Error('boom')
          },
        })
        expect(
          await canDeleteQuestion(
            makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
          ),
        ).toBe(false)
      })

      it('returns false when author field is missing', async () => {
        const payload = makePayload({ findByID: async () => ({}) })
        expect(
          await canDeleteQuestion(
            makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
          ),
        ).toBe(false)
      })

      it('queries the questions collection with depth 0', async () => {
        const payload = makePayload({ findByID: async () => ({ author: 'u1' }) })
        await canDeleteQuestion(
          makeArgs({ collection: 'users', id: 'u1', role: 'teacher' }, payload, 'q1'),
        )
        expect(payload.findByID).toHaveBeenCalledWith({
          collection: 'questions',
          id: 'q1',
          depth: 0,
        })
      })
    })
  })
})
