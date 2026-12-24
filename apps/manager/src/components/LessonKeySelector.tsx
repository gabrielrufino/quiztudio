'use client'

import React, { useEffect, useState, useMemo } from 'react'
import { useField, useConfig, useEditDepth } from '@payloadcms/ui'

/* --- Types --- */

type LessonOption = {
  lessonRef: string
  lessonTitle: string
  pathId: string
  pathTitle: string
  sectionSlug: string
  sectionTitle: string
  sectionOrder: number
  lessonOrder: number
}

interface ApiResp {
  docs: Array<{
    _id: string
    title?: string
    sections?: Array<{
      slug?: string
      title?: string
      order?: number
      lessons?: Array<{ title?: string; order?: number }>
    }>
  }>
}

/* --- Styles --- */

const S = {
  container: {
    border: '1px solid var(--theme-elevation-150)',
    borderRadius: '8px',
    padding: '16px',
    backgroundColor: 'var(--theme-elevation-50)',
    marginBottom: '1rem',
  },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
  },
  title: {
    fontSize: '14px',
    fontWeight: 600,
    color: 'var(--theme-elevation-800)',
    margin: 0,
  },
  clearBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--theme-error-500)',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 500,
    padding: '2px 6px',
  },
  search: {
    width: '100%',
    padding: '8px 12px',
    borderRadius: '4px',
    border: '1px solid var(--theme-elevation-200)',
    backgroundColor: 'var(--theme-elevation-0)',
    color: 'var(--theme-elevation-900)',
    fontSize: '13px',
    marginBottom: '12px',
    outline: 'none',
  },
  list: {
    maxHeight: '260px',
    overflowY: 'auto' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '12px',
    paddingRight: '4px',
  },
  pathGroup: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '6px',
  },
  pathTitle: {
    fontSize: '12px',
    fontWeight: 700,
    color: 'var(--theme-elevation-600)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    borderBottom: '1px solid var(--theme-elevation-150)',
    paddingBottom: '4px',
    margin: 0,
  },
  sectionBlock: {
    marginLeft: '8px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '4px',
  },
  sectionTitle: {
    fontSize: '12px',
    fontWeight: 600,
    color: 'var(--theme-elevation-700)',
    margin: '4px 0 2px 0',
  },
  lessonLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13px',
    color: 'var(--theme-elevation-900)',
    cursor: 'pointer',
    marginLeft: '12px',
    padding: '2px 0',
  },
  checkbox: {
    cursor: 'pointer',
    width: '15px',
    height: '15px',
    accentColor: 'var(--theme-elevation-900)',
  },
  loading: {
    fontSize: '13px',
    color: 'var(--theme-elevation-500)',
    textAlign: 'center' as const,
    padding: '16px',
  },
  empty: {
    fontSize: '13px',
    color: 'var(--theme-elevation-500)',
    textAlign: 'center' as const,
    padding: '16px',
  },
}

/* --- Main component --- */

export default function LessonKeySelector() {
  const { config } = useConfig()

  /* Connect to Payload form state for 'lessonKeys' array */
  const { value: rawValue, setValue } = useField<Array<{ ref?: string }>>({ path: 'lessonKeys' })
  const editDepth = useEditDepth()

  /* --- Derived values --- */
  const existingRefs = useMemo(
    () =>
      new Set(
        (Array.isArray(rawValue) ? rawValue : [])
          .map((v) => v?.ref)
          .filter((r): r is string => Boolean(r)),
      ),
    [rawValue],
  )

  const [allOpts, setAllOpts] = useState<LessonOption[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  /* Fetch lessons from all Paths */
  useEffect(() => {
    const url = `${config.serverURL}/api/paths?limit=100&depth=0`
    fetch(url)
      .then((r) => r.json() as Promise<ApiResp>)
      .then((json) => {
        const opts: LessonOption[] = []
        for (const p of json.docs ?? []) {
          for (const s of p.sections ?? []) {
            for (const l of s.lessons ?? []) {
              if (l.title && s.slug) {
                opts.push({
                  lessonRef: `${p._id}|${s.slug}|${l.order}`,
                  lessonTitle: l.title,
                  pathId: p._id,
                  pathTitle: p.title ?? 'Unnamed Path',
                  sectionSlug: s.slug,
                  sectionTitle: s.title ?? s.slug,
                  sectionOrder: s.order ?? Infinity,
                  lessonOrder: l.order ?? 0,
                })
              }
            }
          }
        }
        setAllOpts(
          opts.sort((a, b) => a.sectionOrder - b.sectionOrder || a.lessonOrder - b.lessonOrder),
        )
      })
      .catch((e) => console.error('Failed to load lessons:', e))
      .finally(() => setLoading(false))
  }, [config.serverURL])

  /* Toggle selection */
  const handleToggle = (lessonRef: string) => {
    const next = new Set(existingRefs)
    if (next.has(lessonRef)) {
      next.delete(lessonRef)
    } else {
      next.add(lessonRef)
    }
    // Preserve existing item IDs so Payload CMS can track array items correctly
    const currentIds = new Map(
      (Array.isArray(rawValue) ? rawValue : []).map((item) => [
        (item as any)?.ref,
        (item as any)?.id,
      ]),
    )
    const payloadArray = Array.from(next).map((ref) => ({
      ref,
      id: currentIds.get(ref) ?? undefined,
    }))
    setValue(payloadArray)
  }

  const handleClear = () => {
    setValue([])
  }

  /* Filter options based on search query */
  const filteredOpts = useMemo(() => {
    if (!search.trim()) return allOpts
    const q = search.toLowerCase()
    return allOpts.filter(
      (o) =>
        o.lessonTitle.toLowerCase().includes(q) ||
        o.pathTitle.toLowerCase().includes(q) ||
        o.sectionTitle.toLowerCase().includes(q),
    )
  }, [allOpts, search])

  /* Group options by Path -> Section */
  const grouped = useMemo(() => {
    const map = new Map<
      string,
      {
        pathTitle: string
        sections: Map<string, { sectionTitle: string; lessons: LessonOption[] }>
      }
    >()

    for (const opt of filteredOpts) {
      if (!map.has(opt.pathId)) {
        map.set(opt.pathId, { pathTitle: opt.pathTitle, sections: new Map() })
      }
      const pathEntry = map.get(opt.pathId)!
      if (!pathEntry.sections.has(opt.sectionSlug)) {
        pathEntry.sections.set(opt.sectionSlug, { sectionTitle: opt.sectionTitle, lessons: [] })
      }
      pathEntry.sections.get(opt.sectionSlug)!.lessons.push(opt)
    }

    return map
  }, [filteredOpts])

  /* --- Read-only fallback --- */
  if (editDepth === 0) {
    return (
      <div style={{ ...S.container, backgroundColor: 'var(--theme-elevation-100)' }}>
        <p
          style={{
            ...S.title,
            fontSize: '13px',
            fontWeight: 400,
            color: 'var(--theme-elevation-500)',
          }}
        >
          Select lessons in edit mode
        </p>
      </div>
    )
  }

  return (
    <div style={S.container}>
      <div style={S.headerRow}>
        <p style={S.title}>Select Lessons ({existingRefs.size} selected)</p>
        {existingRefs.size > 0 && (
          <button type="button" onClick={handleClear} style={S.clearBtn}>
            Clear all
          </button>
        )}
      </div>

      <input
        type="text"
        placeholder="Search lessons, sections, or paths..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={S.search}
      />

      {loading ? (
        <div style={S.loading}>Loading available lessons...</div>
      ) : filteredOpts.length === 0 ? (
        <div style={S.empty}>No lessons found.</div>
      ) : (
        <div style={S.list}>
          {Array.from(grouped.entries()).map(([pathId, pathData]) => (
            <div key={pathId} style={S.pathGroup}>
              <h4 style={S.pathTitle}>{pathData.pathTitle}</h4>
              {Array.from(pathData.sections.entries()).map(([secSlug, secData]) => (
                <div key={secSlug} style={S.sectionBlock}>
                  <div style={S.sectionTitle}>{secData.sectionTitle}</div>
                  {secData.lessons.map((lesson) => {
                    const isChecked = existingRefs.has(lesson.lessonRef)
                    return (
                      <label key={lesson.lessonRef} style={S.lessonLabel}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggle(lesson.lessonRef)}
                          style={S.checkbox}
                        />
                        <span>{lesson.lessonTitle}</span>
                      </label>
                    )
                  })}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
