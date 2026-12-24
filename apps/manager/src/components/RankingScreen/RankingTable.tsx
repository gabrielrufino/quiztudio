'use client'

import React from 'react'
import Link from 'next/link'

interface RankingEntry {
  id: string
  displayName: string
  totalXP: number
  position: number
  streak: number
  classNames: string[]
}

interface RankingTableProps {
  data: RankingEntry[]
  loading: boolean
  error: string | null
  onRetry?: () => void
}

const S = {
  wrapper: {
    overflowX: 'auto' as const,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse' as const,
    fontSize: '14px',
  },
  th: {
    textAlign: 'left' as const,
    padding: '10px 12px',
    borderBottom: '2px solid var(--theme-elevation-200)',
    fontSize: '12px',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    color: 'var(--theme-elevation-500)',
    whiteSpace: 'nowrap' as const,
  },
  td: {
    padding: '10px 12px',
    borderBottom: '1px solid var(--theme-elevation-100)',
  },
  rankCell: {
    fontWeight: 700,
    width: '60px',
  },
  medal: (position: number) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
  }),
  medalIcon: (position: number) => ({
    fontSize: '18px',
  }),
  nameLink: {
    color: 'var(--theme-elevation-900)',
    textDecoration: 'none',
    fontWeight: 500,
  },
  xpCell: {
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums' as const,
  },
  streak: {
    color: 'var(--theme-error-500)',
  },
  badge: {
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: '12px',
    fontSize: '11px',
    backgroundColor: 'var(--theme-elevation-100)',
    color: 'var(--theme-elevation-700)',
    marginRight: '4px',
    marginBottom: '2px',
  },
  empty: {
    textAlign: 'center' as const,
    padding: '40px 16px',
    color: 'var(--theme-elevation-500)',
    fontSize: '14px',
  },
  error: {
    textAlign: 'center' as const,
    padding: '40px 16px',
    color: 'var(--theme-error-500)',
    fontSize: '14px',
  },
  skeletonRow: {
    height: '48px',
    backgroundColor: 'var(--theme-elevation-100)',
    borderRadius: '4px',
    marginBottom: '4px',
    animation: 'pulse 1.5s ease-in-out infinite',
  },
  '@keyframes pulse': {
    '0%, 100%': { opacity: 1 },
    '50%': { opacity: 0.4 },
  },
}

function formatXP(xp: number): string {
  if (xp >= 1000) {
    return (xp / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
  }
  return String(xp)
}

export const RankingTable: React.FC<RankingTableProps> = ({ data, loading, error, onRetry }) => {
  if (loading) {
    return (
      <div style={S.wrapper}>
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} style={{ ...S.skeletonRow, width: `${100 - i * 5}%` }} />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div style={S.error}>
        ⚠️ {error}
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            style={{
              marginLeft: '12px',
              padding: '4px 12px',
              borderRadius: '4px',
              border: '1px solid var(--theme-elevation-200)',
              backgroundColor: 'var(--theme-elevation-0)',
              color: 'var(--theme-elevation-900)',
              cursor: 'pointer',
              fontSize: '13px',
            }}
          >
            Tentar novamente
          </button>
        )}
      </div>
    )
  }

  if (data.length === 0) {
    return <div style={S.empty}>Nenhum estudante encontrado no ranking.</div>
  }

  return (
    <div style={S.wrapper}>
      <table style={S.table}>
        <thead>
          <tr>
            <th style={S.th}>#</th>
            <th style={S.th}>Estudante</th>
            <th style={S.th}>Turma(s)</th>
            <th style={{ ...S.th, textAlign: 'right' as const }}>XP</th>
            <th style={S.th}>🔥</th>
          </tr>
        </thead>
        <tbody>
          {data.map((entry) => {
            const medalIcon =
              entry.position === 1
                ? '🥇'
                : entry.position === 2
                  ? '🥈'
                  : entry.position === 3
                    ? '🥉'
                    : null

            return (
              <tr
                key={entry.id}
                style={{
                  backgroundColor:
                    entry.position <= 3 ? 'var(--theme-elevation-50)' : 'transparent',
                }}
              >
                <td style={{ ...S.td, ...S.rankCell }}>
                  {medalIcon ? (
                    <span style={S.medal(entry.position)}>
                      <span style={S.medalIcon(entry.position)}>{medalIcon}</span>
                      {entry.position}
                    </span>
                  ) : (
                    entry.position
                  )}
                </td>
                <td style={S.td}>
                  <Link href={`/admin/collections/students/${entry.id}`} style={S.nameLink}>
                    {entry.displayName}
                  </Link>
                </td>
                <td style={S.td}>
                  {entry.classNames.length > 0 ? (
                    entry.classNames.map((name) => (
                      <span key={name} style={S.badge}>
                        {name}
                      </span>
                    ))
                  ) : (
                    <span style={{ color: 'var(--theme-elevation-400)' }}>—</span>
                  )}
                </td>
                <td style={{ ...S.td, ...S.xpCell, textAlign: 'right' as const }}>
                  {formatXP(entry.totalXP)}
                </td>
                <td style={{ ...S.td, ...S.streak }}>{entry.streak}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
