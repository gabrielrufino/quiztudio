'use client'

import React, { useState, useEffect } from 'react'
import { useRanking } from './useRanking'
import { Filters } from './Filters'
import { RankingTable } from './RankingTable'

interface ClassOption {
  id: string
  name: string
}

export default function RankingScreenClient() {
  const [viewMode, setViewMode] = useState<'all' | 'class'>('all')
  const [classId, setClassId] = useState<string | undefined>(undefined)
  const [classes, setClasses] = useState<ClassOption[]>([])

  const { data, loading, error, refetch } = useRanking(viewMode === 'class' ? classId : undefined)

  useEffect(() => {
    let cancelled = false

    fetch('/api/classes?limit=100&depth=0')
      .then((res) => {
        if (!res.ok) return null
        return res.json()
      })
      .then((json) => {
        if (!cancelled && json?.docs) {
          const classOptions = json.docs.map((c: any) => ({
            id: c.id,
            name: c.name || 'Turma sem nome',
          }))
          setClasses(classOptions)
        }
      })
      .catch(() => {
        // ignore
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <>
      <Filters
        viewMode={viewMode}
        onViewModeChange={(mode) => {
          setViewMode(mode)
          if (mode === 'all') setClassId(undefined)
        }}
        classId={classId}
        onClassChange={(newClassId) => setClassId(newClassId)}
        classes={classes}
      />

      <RankingTable data={data} loading={loading} error={error} onRetry={refetch} />
    </>
  )
}
