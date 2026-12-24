import { Link } from '@payloadcms/ui'

export default function RankingNavLink() {
  return (
    <Link
      href="/admin/ranking"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        padding: '0.5rem 0.75rem',
        color: 'var(--theme-elevation-800)',
        textDecoration: 'none',
        fontSize: '14px',
        fontWeight: 500,
        borderRadius: '4px',
        transition: 'background-color 0.2s',
      }}
    >
      <span role="img" aria-label="trophy">
        🏆
      </span>
      <span>Ranking dos Estudantes</span>
    </Link>
  )
}
