'use client'

import { Button, useAuth, useDocumentInfo } from '@payloadcms/ui'
import React, { useCallback, useEffect, useState } from 'react'

interface StudentStatus {
  telegramId?: number | null
  inviteCodeExpiresAt?: string | null
  inviteCodeUsedAt?: string | null
}

interface ApiResult {
  error?: string
}

type Feedback = { type: 'success' | 'error'; message: string } | null

const MANAGER_ROLES = ['admin', 'coordinator']

function formatDate(value?: string | null): string {
  return value ? new Date(value).toLocaleString('en-US') : ''
}

function describeStatus(student: StudentStatus, now: Date): string {
  if (student.telegramId) {
    return `Linked to Telegram${student.inviteCodeUsedAt ? ` since ${formatDate(student.inviteCodeUsedAt)}` : ''}.`
  }
  if (student.inviteCodeExpiresAt) {
    const expiresAt = new Date(student.inviteCodeExpiresAt)
    if (expiresAt.getTime() > now.getTime()) {
      return `Invite code pending. Expires ${formatDate(student.inviteCodeExpiresAt)}.`
    }
    return `Invite code expired on ${formatDate(student.inviteCodeExpiresAt)}.`
  }
  return 'Not linked. No active invite code.'
}

/**
 * Coordinator panel for a student: shows the Telegram link status and offers
 * the reissue-invite and unlink-telegram actions. Only admins and coordinators can act.
 */
export default function StudentInvitePanel() {
  const { id, collectionSlug } = useDocumentInfo()
  const { user } = useAuth<{ role?: string }>()
  const [student, setStudent] = useState<StudentStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)

  const canManage = MANAGER_ROLES.includes(user?.role ?? '')
  const isStudent = collectionSlug === 'students' && Boolean(id)

  useEffect(() => {
    if (!isStudent) return
    let cancelled = false

    fetch(`/api/students/${id}?depth=0`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: StudentStatus | null) => {
        if (!cancelled && json) setStudent(json)
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [id, isStudent])

  if (!isStudent) return null

  const isLinked = Boolean(student?.telegramId)

  async function runAction(action: 'reissue-invite' | 'unlink-telegram', message: string) {
    if (!window.confirm(message)) return

    setBusy(true)
    setFeedback(null)
    try {
      const res = await fetch(`/api/students/${id}/${action}`, { method: 'POST' })
      const body = (await res.json().catch(() => ({}))) as ApiResult
      if (!res.ok) {
        setFeedback({ type: 'error', message: body.error ?? 'The action failed.' })
        return
      }
      // The form still holds the old telegramId. Reloading stops a later Save from restoring it.
      window.location.reload()
    } catch {
      setFeedback({ type: 'error', message: 'Network error. Try again.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      style={{
        border: '1px solid var(--theme-elevation-150)',
        borderRadius: '4px',
        padding: '16px',
        marginBottom: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <span style={{ fontWeight: 600, color: 'var(--theme-elevation-900)' }}>Telegram access</span>
      <span style={{ color: 'var(--theme-elevation-700)' }}>
        {student ? describeStatus(student, new Date()) : 'Loading status...'}
      </span>

      {canManage && student && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button
            buttonStyle="secondary"
            size="small"
            disabled={busy || isLinked}
            onClick={() =>
              runAction(
                'reissue-invite',
                'Reissue the invite code? The current code stops working and a new one is emailed to the student.',
              )
            }
          >
            Reissue invite
          </Button>
          <Button
            buttonStyle="secondary"
            size="small"
            disabled={busy || !isLinked}
            onClick={() =>
              runAction(
                'unlink-telegram',
                'Unlink the Telegram account? The student must link again with a new invite code.',
              )
            }
          >
            Unlink Telegram
          </Button>
        </div>
      )}

      {feedback && (
        <span
          style={{
            color:
              feedback.type === 'error' ? 'var(--theme-error-500)' : 'var(--theme-success-500)',
          }}
        >
          {feedback.message}
        </span>
      )}
    </div>
  )
}
