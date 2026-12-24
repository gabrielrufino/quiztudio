import { Gutter } from '@payloadcms/ui'
import { DefaultTemplate } from '@payloadcms/next/templates'
import type { AdminViewServerProps } from 'payload'
import RankingScreenClient from './RankingScreenClient'

export default function RankingScreen(props: AdminViewServerProps) {
  const { initPageResult, params, searchParams } = props
  const { req, permissions, visibleEntities } = initPageResult

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={initPageResult.locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user || undefined}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <span
          style={{
            fontSize: '24px',
            fontWeight: 700,
            marginBottom: '1.5rem',
            color: 'var(--theme-elevation-900)',
          }}
        >
          🏆 Ranking dos Estudantes
        </span>

        <RankingScreenClient />
      </Gutter>
    </DefaultTemplate>
  )
}
