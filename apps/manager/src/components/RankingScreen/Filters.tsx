'use client'

import React from 'react'

interface FiltersProps {
  viewMode: 'all' | 'class'
  onViewModeChange: (mode: 'all' | 'class') => void
  classId: string | undefined
  onClassChange: (classId: string | undefined) => void
  classes: Array<{ id: string; name: string }>
}

const S = {
  container: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    marginBottom: '1.5rem',
  },
  toggleGroup: {
    display: 'flex',
    borderRadius: '6px',
    overflow: 'hidden',
    border: '1px solid var(--theme-elevation-200)',
  },
  toggleBtn: (active: boolean) => ({
    padding: '6px 16px',
    border: 'none',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 500,
    backgroundColor: active ? 'var(--theme-elevation-900)' : 'var(--theme-elevation-0)',
    color: active ? 'var(--theme-elevation-0)' : 'var(--theme-elevation-800)',
    transition: 'background-color 0.15s ease',
  }),
  select: {
    padding: '6px 12px',
    borderRadius: '6px',
    border: '1px solid var(--theme-elevation-200)',
    backgroundColor: 'var(--theme-elevation-0)',
    color: 'var(--theme-elevation-900)',
    fontSize: '13px',
    outline: 'none',
    cursor: 'pointer',
  },
  label: {
    fontSize: '13px',
    color: 'var(--theme-elevation-600)',
    fontWeight: 500,
  },
}

export const Filters: React.FC<FiltersProps> = ({
  viewMode,
  onViewModeChange,
  classId,
  onClassChange,
  classes,
}) => {
  return (
    <div style={S.container}>
      <span style={S.label}>Exibir:</span>
      <div style={S.toggleGroup}>
        <button
          type="button"
          style={S.toggleBtn(viewMode === 'all')}
          onClick={() => onViewModeChange('all')}
        >
          Geral
        </button>
        <button
          type="button"
          style={S.toggleBtn(viewMode === 'class')}
          onClick={() => onViewModeChange('class')}
        >
          Por Turma
        </button>
      </div>

      {viewMode === 'class' && (
        <select
          value={classId || ''}
          onChange={(e) => onClassChange(e.target.value || undefined)}
          style={S.select}
        >
          <option value="">Selecione uma turma...</option>
          {classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              {cls.name}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
