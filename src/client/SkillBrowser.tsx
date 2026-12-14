import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { Translate } from '@deepseek-ai/dsh-client-ui-slots/client'
import {
  type CatalogResponse,
  type SkillDetailResponse,
} from '../contracts.ts'
import { focusableElements, trapTab } from './focus.ts'
import { Dashboard } from './Dashboard.tsx'
import { SkillExplorer } from './SkillExplorer.tsx'
import { SkillDetail } from './SkillDetail.tsx'
import type { SkillBrowserLocaleKey } from './locales.ts'

export type SkillBrowserTranslate = Translate<SkillBrowserLocaleKey>

export interface SkillBrowserClient {
  catalog(sessionId: string, signal?: AbortSignal): Promise<CatalogResponse>
  detail(sessionId: string, name: string, signal?: AbortSignal): Promise<SkillDetailResponse>
  subscribe(sessionId: string, onCatalog: () => void): () => void
}

/** 一级面板挂载的对外 props；sessionId 由面板内部固定提供（host 仅做非空校验）。 */
export interface SkillBrowserPanelProps {
  api: SkillBrowserClient
  t: SkillBrowserTranslate
}

/** 面板固定会话标识：catalog/detail/events 均要求非空 sessionId，但 host 不读取其内容。 */
const PANEL_SESSION_ID = 'qx-skill-browser-panel'

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function CatalogState({ title, detail, t, retry }: {
  title: string
  detail?: string
  t: SkillBrowserTranslate
  retry?: () => void
}): React.JSX.Element {
  return (
    <div className="qx-sb-state"><div className="qx-sb-state-inner">
      <strong>{title}</strong>
      {detail && <div>{detail}</div>}
      {retry && <p><button type="button" className="qx-sb-button" onClick={retry}>{t('action.retry')}</button></p>}
    </div></div>
  )
}

export function SkillBrowserPanel({ api, t }: SkillBrowserPanelProps): React.JSX.Element {
  const sessionId = PANEL_SESSION_ID
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const catalogAbort = useRef<AbortController | null>(null)
  const detailAbort = useRef<AbortController | null>(null)
  const catalogGeneration = useRef(0)
  const detailGeneration = useRef(0)
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [needsReview, setNeedsReview] = useState(false)
  const [selectedName, setSelectedName] = useState<string | null>(null)
  const [detail, setDetail] = useState<SkillDetailResponse | null>(null)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailRefreshKey, setDetailRefreshKey] = useState(0)
  const selectedNameRef = useRef<string | null>(null)
  selectedNameRef.current = selectedName

  const loadCatalog = useCallback(async () => {
    catalogAbort.current?.abort()
    const controller = new AbortController()
    const generation = ++catalogGeneration.current
    catalogAbort.current = controller
    setLoading(true)
    setCatalogError(null)
    try {
      const next = await api.catalog(sessionId, controller.signal)
      if (controller.signal.aborted || generation !== catalogGeneration.current) return
      setCatalog(next)
      const selected = selectedNameRef.current
      if (selected && next.skills.some(skill => skill.name === selected)) {
        setDetailRefreshKey(current => current + 1)
      } else if (selected) {
        setSelectedName(null)
      }
    } catch (error) {
      if (!controller.signal.aborted && generation === catalogGeneration.current && !isAbort(error)) {
        setCatalogError(messageOf(error))
      }
    } finally {
      if (!controller.signal.aborted && generation === catalogGeneration.current) setLoading(false)
    }
  }, [api, sessionId])

  const closeDetail = useCallback(() => {
    const name = selectedNameRef.current
    detailAbort.current?.abort()
    setSelectedName(null)
    setDetail(null)
    setDetailError(null)
    queueMicrotask(() => {
      if (!name) return
      const card = [...(dialogRef.current?.querySelectorAll<HTMLElement>('[data-skill-card]') ?? [])]
        .find(element => element.dataset.skillCard === name)
      card?.focus()
    })
  }, [])

  useEffect(() => {
    void loadCatalog()
    const dispose = api.subscribe(sessionId, () => { void loadCatalog() })
    return () => {
      catalogGeneration.current += 1
      catalogAbort.current?.abort()
      detailGeneration.current += 1
      detailAbort.current?.abort()
      dispose()
    }
  }, [api, loadCatalog, sessionId])

  useEffect(() => {
    if (!selectedName) return
    detailAbort.current?.abort()
    const controller = new AbortController()
    const generation = ++detailGeneration.current
    detailAbort.current = controller
    setDetail(null)
    setDetailError(null)
    setDetailLoading(true)
    void api.detail(sessionId, selectedName, controller.signal).then(next => {
      if (!controller.signal.aborted && generation === detailGeneration.current) setDetail(next)
    }).catch(error => {
      if (!controller.signal.aborted && generation === detailGeneration.current && !isAbort(error)) {
        setDetailError(messageOf(error))
      }
    }).finally(() => {
      if (!controller.signal.aborted && generation === detailGeneration.current) setDetailLoading(false)
    })
    queueMicrotask(() => dialogRef.current?.querySelector<HTMLElement>('.qx-sb-modal .qx-sb-icon-button')?.focus())
    return () => controller.abort()
  }, [api, detailRefreshKey, selectedName, sessionId])

  useEffect(() => {
    queueMicrotask(() => searchRef.current?.focus())
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && selectedNameRef.current) {
        event.preventDefault()
        closeDetail()
        return
      }
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const target = event.target as HTMLElement | null
        const typing = target !== null && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
        if (!typing && selectedNameRef.current === null) {
          event.preventDefault()
          searchRef.current?.focus()
          return
        }
      }
      if (dialogRef.current) trapTab(event, dialogRef.current)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [closeDetail])

  const skills = catalog?.skills ?? []
  const formattedTime = catalog ? new Date(catalog.generatedAt).toLocaleString() : ''

  return (
    <div ref={dialogRef} className="qx-sb-page" role="region" aria-labelledby={titleId} tabIndex={-1}>
      <div className="qx-sb-header">
        <div className="qx-sb-heading">
          <span className="qx-sb-mark" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 128 128" aria-hidden="true"><defs><linearGradient id="qxsb-logo-tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4d83ff"/><stop offset="1" stop-color="#8b72f0"/></linearGradient></defs><rect x="4" y="4" width="120" height="120" rx="28" fill="url(#qxsb-logo-tile)"/><g transform="translate(64 64)"><path d="M-8 -30a8 8 0 0 1 16 0V-24h12a6 6 0 0 1 6 6v12h6a8 8 0 0 1 0 16h-6v12a6 6 0 0 1-6 6H-18a6 6 0 0 1-6-6V-18a6 6 0 0 1 6-6h10Z" fill="none" stroke="#ffffff" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="8" cy="18" r="4.5" fill="#ffffff" opacity="0.9"/></g></svg></span>
          <div>
            <h1 id={titleId} className="qx-sb-title">{t('dialog.title')}</h1>
            <p className="qx-sb-context">
              <span>{t('dialog.context')}</span>
              {catalog && <span>{t('dialog.count', { count: catalog.skills.length })}</span>}
              {catalog && <span>{t('dialog.generatedAt', { time: formattedTime })}</span>}
            </p>
          </div>
        </div>
        <div className="qx-sb-actions">
          <button type="button" className="qx-sb-button" disabled={loading} onClick={() => { void loadCatalog() }} aria-label={t('action.refresh')}>
            <span aria-hidden="true">↻</span> <span className="qx-sb-button-label">{t('action.refresh')}</span>
          </button>
        </div>
      </div>
      <div className="qx-sb-controls">
        <div className="qx-sb-search-wrap">
          <span className="qx-sb-search-glyph" aria-hidden="true">⌕</span>
          <input
            ref={searchRef}
            className="qx-sb-search"
            type="search"
            value={query}
            placeholder={t('search.placeholder')}
            onChange={event => setQuery(event.currentTarget.value)}
          />
          {query && <button type="button" className="qx-sb-button qx-sb-icon-button qx-sb-clear" aria-label={t('search.clear')} onClick={() => setQuery('')}>×</button>}
        </div>
      </div>
      <main className="qx-sb-main">
        {catalog && skills.length > 0 && (
          <Dashboard skills={skills} pendingActive={needsReview} onPendingToggle={() => setNeedsReview(current => !current)} t={t} />
        )}
        {catalog && <div className="qx-sb-context" title={catalog.cwd}>{t('dialog.cwd', { cwd: catalog.cwd })}</div>}
        {catalog && catalogError && <p className="qx-sb-notice" role="status">{t('status.refreshError', { message: catalogError })}</p>}
        {catalog && !catalog.complete && <p className="qx-sb-notice">{t('status.incomplete')}</p>}
        {!catalog && loading && <CatalogState title={t('status.loading')} t={t} />}
        {catalogError && !catalog && <CatalogState title={t('status.error', { message: catalogError })} retry={() => { void loadCatalog() }} t={t} />}
        {catalog && skills.length === 0 && <CatalogState title={t('status.empty')} t={t} />}
        {catalog && skills.length > 0 && <SkillExplorer skills={skills} query={query} onQueryChange={setQuery} t={t} onOpen={setSelectedName} activeCategory={activeCategory} onActiveCategoryChange={setActiveCategory} needsReview={needsReview} onNeedsReviewToggle={() => setNeedsReview(current => !current)} />}
      </main>
      {selectedName && (
        <SkillDetail
          name={selectedName}
          detail={detail}
          loading={detailLoading}
          error={detailError}
          t={t}
          onClose={closeDetail}
          onRetry={() => {
            const current = selectedName
            setSelectedName(null)
            queueMicrotask(() => setSelectedName(current))
          }}
        />
      )}
    </div>
  )
}

export function firstFocusableInSkillBrowser(root: HTMLElement): HTMLElement | undefined {
  return focusableElements(root)[0]
}
