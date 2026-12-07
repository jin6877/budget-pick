import { useEffect, useState, useSyncExternalStore } from 'react'
import { fetchMe } from './api'
import { SKIP, type Category, type Me, type Picks, type SetData } from './types'

/* ---------- 쿼리 파라미터 라우팅 (nginx 에 딥경로 폴백이 없다) ---------- */

export type Route =
  | { view: 'home' }
  | { view: 'play'; t: number }
  | { view: 'result'; t: number; p?: string }
  | { view: 'new' }
  | { view: 'edit'; t: number }
  | { view: 'mine' }

export const APP_BASE = import.meta.env.BASE_URL // 운영: /apps/budget-pick/

export function parseRoute(search: string): Route {
  const q = new URLSearchParams(search)
  const view = q.get('view')
  const tRaw = q.get('t')
  const t = tRaw && /^\d{1,12}$/.test(tRaw) ? Number(tRaw) : null
  if (view === 'new') return { view: 'new' }
  if (view === 'mine') return { view: 'mine' }
  if (view === 'edit' && t) return { view: 'edit', t }
  if (view === 'result' && t) {
    const p = q.get('p')
    return { view: 'result', t, p: p && /^[\d.-]{1,400}$/.test(p) ? p : undefined }
  }
  if (t) return { view: 'play', t }
  return { view: 'home' }
}

export function routeHref(r: Route): string {
  const q = new URLSearchParams()
  if ('t' in r) q.set('t', String(r.t))
  if (r.view !== 'home' && r.view !== 'play') q.set('view', r.view)
  if (r.view === 'result' && r.p) q.set('p', r.p)
  const s = q.toString()
  return APP_BASE + (s ? `?${s}` : '')
}

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
window.addEventListener('popstate', emit)

export function navigate(r: Route, opts: { replace?: boolean } = {}) {
  const href = routeHref(r)
  if (opts.replace) history.replaceState(null, '', href)
  else history.pushState(null, '', href)
  window.scrollTo(0, 0)
  emit()
}

export function useRoute(): Route {
  const search = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => location.search,
  )
  return parseRoute(search)
}

/** <a> 클릭을 SPA 이동으로 가로채는 핸들러 (새 탭/수정키 클릭은 브라우저에 맡김) */
export function linkProps(r: Route) {
  return {
    href: routeHref(r),
    onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      navigate(r)
    },
  }
}

export function absUrl(r: Route): string {
  return location.origin + routeHref(r)
}

/* ---------- 로그인 상태 (brag 계정 공유) ---------- */

type AuthState = { status: 'loading' } | { status: 'in'; me: Me } | { status: 'out' }
let authCache: Promise<Me | null> | null = null

export function useAuth(): AuthState {
  const [s, setS] = useState<AuthState>({ status: 'loading' })
  useEffect(() => {
    let alive = true
    if (!authCache) authCache = fetchMe().catch(() => null)
    authCache.then((me) => alive && setS(me ? { status: 'in', me } : { status: 'out' }))
    return () => {
      alive = false
    }
  }, [])
  return s
}

/* ---------- 공유 ---------- */

export async function shareLink(title: string, url: string, text?: string): Promise<'shared' | 'copied' | 'failed'> {
  if (navigator.share) {
    try {
      await navigator.share({ title, url, text })
      return 'shared'
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'shared'
    }
  }
  try {
    await navigator.clipboard.writeText(text ? `${text}\n${url}` : url)
    return 'copied'
  } catch {
    return 'failed'
  }
}

/* ---------- 돈 ---------- */

/** 만원 단위 정수 → '1억 2,000만원' / '35만원' / '0원' */
export function won(manwon: number): string {
  if (!manwon) return '0원'
  const neg = manwon < 0
  const v = Math.abs(manwon)
  const eok = Math.floor(v / 10000)
  const man = v % 10000
  const parts: string[] = []
  if (eok) parts.push(`${eok.toLocaleString('ko-KR')}억`)
  if (man) parts.push(`${man.toLocaleString('ko-KR')}만`)
  return (neg ? '-' : '') + parts.join(' ') + '원'
}

export const fmt = (n: number) => n.toLocaleString('ko-KR')
export const pct = (n: number) => (Number.isFinite(n) ? `${Math.round(n * 100)}%` : '0%')

/* ---------- 선택 / 계산 ---------- */

export function priceOf(cat: Category, optId: number | undefined): number {
  if (optId === undefined || optId === SKIP) return 0
  return cat.options.find((o) => o.id === optId)?.price ?? 0
}

export function spentOf(data: SetData, picks: Picks): number {
  return data.categories.reduce((s, c) => s + priceOf(c, picks[c.id]), 0)
}

export function minTotal(data: Pick<SetData, 'categories' | 'allowSkip'>): number {
  if (data.allowSkip) return 0
  return data.categories.reduce((s, c) => s + (c.options.length ? Math.min(...c.options.map((o) => o.price)) : 0), 0)
}

export function maxTotal(data: Pick<SetData, 'categories'>): number {
  return data.categories.reduce((s, c) => s + (c.options.length ? Math.max(...c.options.map((o) => o.price)) : 0), 0)
}

/** 결과 URL 용 인코딩: '항목-선택지.항목-선택지' (0 = 안 삼) */
export function encodePicks(data: SetData, picks: Picks): string {
  return data.categories.map((c) => `${c.id}-${picks[c.id] ?? SKIP}`).join('.')
}

export function decodePicks(data: SetData, p: string | undefined): Picks | null {
  if (!p) return null
  const out: Picks = {}
  for (const pair of p.split('.')) {
    const [c, o] = pair.split('-').map(Number)
    const cat = data.categories.find((x) => x.id === c)
    if (!cat || !Number.isInteger(o)) continue
    if (o === SKIP ? data.allowSkip : cat.options.some((x) => x.id === o)) out[c] = o
  }
  // 모든 항목이 채워지고 예산 안이어야 유효한 결과
  if (data.categories.some((c) => out[c.id] === undefined)) return null
  if (spentOf(data, out) > data.budget) return null
  return out
}

export const pickKey = (catId: number, optId: number) => `pick:${catId}:${optId === SKIP ? 'none' : optId}`

/** 받침 유무에 따른 조사: josa('스쿠터','을','를') → '를' */
export function josa(word: string, withFinal: string, without: string): string {
  const ch = word.trim().slice(-1)
  const code = ch.charCodeAt(0) - 0xac00
  if (code < 0 || code > 11171) return without
  return code % 28 ? withFinal : without
}
