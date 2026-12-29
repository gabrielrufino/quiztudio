'use client'

import React from 'react'
import { useRanking } from './useRanking'
import { RankingTable } from './RankingTable'

export default function RankingScreenClient() {
  const { data, loading, error, refetch } = useRanking()

  return (
    <RankingTable data={data} loading={loading} error={error} onRetry={refetch} />
  )
}
