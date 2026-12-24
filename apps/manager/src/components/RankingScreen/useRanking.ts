'use client'

import { useState, useEffect } from 'react'

interface RankingEntry {
  id: string
  displayName: string
  totalXP: number
  position: number
  streak: number
  classNames: string[]
}

interface UseRankingReturn {
  data: RankingEntry[]
  loading: boolean
  error: string | null
  refetch: () => void
}

export function useRanking(classId?: string): UseRankingReturn {
  const [data, setData] = useState<RankingEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refetchKey, setRefetchKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    const params = new URLSearchParams()
    if (classId) {
      params.set('class_id', classId)
    }

    const controller = new AbortController()

    fetch(`/api/students/leaderboard?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Erro ao carregar ranking')
        return res.json()
      })
      .then((json: RankingEntry[]) => {
        if (!cancelled) {
          setData(json)
          setLoading(false)
          setError(null)
        }
      })
      .catch((err) => {
        if (!cancelled && err.name !== 'AbortError') {
          setData([])
          setLoading(false)
          setError(err instanceof Error ? err.message : 'Erro desconhecido')
        }
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [classId, refetchKey])

  const refetch = () => {
    setRefetchKey((prev) => prev + 1)
  }

  return { data, loading, error, refetch }
}
