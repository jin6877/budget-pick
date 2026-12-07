import { useEffect, useState } from 'react'
import { listSets, type Sort } from '../api'
import { fmt, linkProps, maxTotal, won } from '../lib'
import type { Doc } from '../types'
import { Bills, Button, Emoji, Loading, Notice } from './ui'

export function Home() {
  const [sort, setSort] = useState<Sort>('popular')
  const [items, setItems] = useState<Doc[]>([])
  const [page, setPage] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    document.title = '100만원 주면 뭐 살래? 예산 게임 — BRAG'
  }, [])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    listSets(sort, page)
      .then((r) => {
        if (!alive) return
        setItems((prev) => (page === 0 ? r.items : [...prev, ...r.items]))
        setHasNext(r.hasNext)
      })
      .catch((e: Error) => alive && setError(e.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [sort, page])

  const changeSort = (s: Sort) => {
    if (s === sort) return
    setItems([])
    setPage(0)
    setSort(s)
  }

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6">
      <section className="border-t-2 border-ink pt-8 pb-10 sm:pt-12">
        <h1 className="font-display text-[44px] leading-[1.08] sm:text-[72px]">
          100만원 주면
          <br />
          뭐 살래?
        </h1>
        <p className="mt-4 max-w-[30em] text-[16px] leading-relaxed text-dim sm:text-[17px]">
          차, 집, 연봉, 이상형까지 전부 값이 매겨져 있어요. 다 사기엔 돈이 모자라니, 뭘 포기할지 골라 보세요. 다른 사람들은 뭘 샀는지도 보여 드려요.
        </p>
        <Bills remaining={100} budget={100} onLight className="mt-8 max-w-md" billClass="h-5 sm:h-9" />
      </section>

      <div role="tablist" aria-label="정렬" className="flex gap-6 border-b-2 border-ink/25">
        {(
          [
            ['popular', '많이 한 순'],
            ['recent', '새로 나온 순'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={sort === key}
            onClick={() => changeSort(key)}
            className={`-mb-[2px] border-b-4 pb-2 text-[16px] font-bold ${sort === key ? 'border-ink text-ink' : 'border-transparent text-dim hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-6">
          <Notice>{error}</Notice>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="py-16">
          <p className="font-display text-3xl">아직 게임이 없어요</p>
          <p className="mt-2 text-dim">예산과 가격표를 직접 정해 첫 게임을 열어 보세요.</p>
          <a {...linkProps({ view: 'new' })} className="mt-5 inline-block border-2 border-ink bg-ink px-4 py-2 font-bold text-slip">
            게임 만들기
          </a>
        </div>
      )}

      <ul className="mt-6 grid gap-4 sm:gap-5 md:grid-cols-2">
        {items.map((d) => (
          <SetCard key={d.sn} doc={d} />
        ))}
      </ul>

      {loading && <Loading />}
      {!loading && hasNext && (
        <div className="mt-10 flex justify-center">
          <Button onClick={() => setPage((p) => p + 1)}>더 보기</Button>
        </div>
      )}
    </main>
  )
}

/** 수표 한 장 모양의 게임 카드: 왼쪽 표제, 오른쪽 금액란 */
export function SetCard({ doc, children }: { doc: Doc; children?: React.ReactNode }) {
  const plays = doc.counters.plays ?? 0
  const d = doc.data
  const ratio = d.budget > 0 ? maxTotal(d) / d.budget : 0
  return (
    <li className="min-w-0 border-2 border-ink bg-slip">
      <a {...linkProps({ view: 'play', t: doc.sn })} className="group grid grid-cols-[1fr_auto] gap-x-4 p-4 sm:p-5">
        <div className="min-w-0">
          <h2 className="line-clamp-2 text-[17px] leading-snug font-bold group-hover:underline sm:text-[18px]">{d.title}</h2>
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label={d.categories.map((c) => c.name).join(', ')}>
            {d.categories.map((c) => (c.emoji ? <Emoji key={c.id} emoji={c.emoji} size="22px" /> : null))}
          </div>
        </div>
        <div className="border-l border-dashed border-rule pl-4 text-right">
          <p className="text-xs text-soft">예산</p>
          <p className="font-display text-[26px] leading-tight sm:text-[30px]">{won(d.budget)}</p>
          {ratio > 1 && <p className="mt-1 text-xs text-soft">전부 사면 {ratio.toFixed(1)}배</p>}
        </div>
      </a>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-dashed border-rule px-4 py-2 text-[13px] text-soft sm:px-5">
        <span>
          <b className="tnum font-bold text-ink">{fmt(plays)}</b>명이 골랐어요
        </span>
        <span>항목 {d.categories.length}개</span>
        <span className="max-w-full truncate">만든 사람 {doc.ownerNickname}</span>
      </div>
      {children}
    </li>
  )
}
