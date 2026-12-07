import { useEffect, useRef, useState } from 'react'
import { addCounters, getSet } from '../api'
import { absUrl, encodePicks, fmt, linkProps, navigate, pickKey, priceOf, shareLink, spentOf, won } from '../lib'
import { SKIP, type Category, type Doc, type Picks } from '../types'
import { Bills, Button, Emoji, Loading, Notice } from './ui'

const storeKey = (sn: number) => `budget-pick:picks:${sn}`

function loadPicks(sn: number): Picks {
  try {
    const raw = sessionStorage.getItem(storeKey(sn))
    const v = raw ? (JSON.parse(raw) as Picks) : {}
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

export function useDoc(sn: number) {
  const [doc, setDoc] = useState<Doc | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    getSet(sn)
      .then((d) => alive && setDoc(d))
      .catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [sn])
  return { doc, error, setDoc }
}

export function PlayPage({ sn }: { sn: number }) {
  const { doc, error } = useDoc(sn)
  useEffect(() => {
    if (doc) document.title = `${doc.data.title} — 백만원 게임`
  }, [doc])
  if (error)
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <Notice>{error}</Notice>
        <a {...linkProps({ view: 'home' })} className="mt-6 inline-block font-bold underline">
          다른 게임 보러 가기
        </a>
      </main>
    )
  if (!doc)
    return (
      <main className="mx-auto max-w-5xl px-4 sm:px-6">
        <Loading />
      </main>
    )
  return <Play doc={doc} />
}

function Play({ doc }: { doc: Doc }) {
  const d = doc.data
  const [picks, setPicks] = useState<Picks>(() => {
    // 저장해 둔 선택이 지금 세트와 안 맞으면(수정됨) 버린다
    const saved = loadPicks(doc.sn)
    const ok: Picks = {}
    for (const c of d.categories) {
      const o = saved[c.id]
      if (o === undefined) continue
      if (o === SKIP ? d.allowSkip : c.options.some((x) => x.id === o)) ok[c.id] = o
    }
    return spentOf(d, ok) <= d.budget ? ok : {}
  })
  const [lastTouched, setLastTouched] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [shareMsg, setShareMsg] = useState<string | null>(null)
  const submitted = useRef(false)

  useEffect(() => {
    try {
      sessionStorage.setItem(storeKey(doc.sn), JSON.stringify(picks))
    } catch {
      /* 저장 못 해도 플레이에는 지장 없음 */
    }
  }, [picks, doc.sn])

  const spent = spentOf(d, picks)
  const remaining = d.budget - spent
  const chosen = d.categories.filter((c) => picks[c.id] !== undefined).length
  const complete = chosen === d.categories.length

  function choose(cat: Category, optId: number) {
    setPicks((p) => {
      const next = { ...p }
      if (next[cat.id] === optId) delete next[cat.id]
      else next[cat.id] = optId
      return next
    })
    setLastTouched(`${cat.id}:${optId}`)
  }

  async function submit() {
    if (!complete || submitting || submitted.current) return
    submitted.current = true
    setSubmitting(true)
    setError(null)
    const inc: Record<string, number> = { plays: 1 }
    for (const c of d.categories) inc[pickKey(c.id, picks[c.id])] = 1
    try {
      await addCounters(doc.sn, inc)
    } catch {
      // 집계에 못 넣어도 내 결과는 보여준다
    }
    try {
      sessionStorage.removeItem(storeKey(doc.sn))
    } catch {
      /* noop */
    }
    navigate({ view: 'result', t: doc.sn, p: encodePicks(d, picks) })
  }

  async function share() {
    const r = await shareLink(d.title, absUrl({ view: 'play', t: doc.sn }))
    setShareMsg(r === 'copied' ? '링크를 복사했어요.' : r === 'failed' ? '링크를 복사하지 못했어요.' : null)
  }

  const missing = d.categories.length - chosen

  return (
    <>
      {/* 남은 예산: 스크롤해도 항상 보이는 띠지 */}
      <div className="sticky top-0 z-20 border-y-2 border-ink bg-ink text-slip" role="region" aria-label="남은 예산">
        <div className="mx-auto grid max-w-5xl grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:grid-cols-[auto_1fr_auto] sm:px-6 sm:py-3">
          <div className="flex items-baseline gap-2" aria-live="polite">
            <span className="text-[13px] text-note">남은 돈</span>
            <span className="tnum font-display text-[28px] leading-none text-note sm:text-[34px]">{won(remaining)}</span>
          </div>
          <p className="text-right text-[13px] text-slip/80 sm:order-3">
            {complete ? '다 골랐어요' : `${d.categories.length}개 중 ${chosen}개 골랐어요`}
          </p>
          <Bills remaining={remaining} budget={d.budget} className="col-span-2 sm:order-2 sm:col-span-1" billClass="h-4 sm:h-6" />
        </div>
      </div>

      <main className="mx-auto max-w-5xl px-4 sm:px-6">
        <section className="pt-6 pb-2">
          <h1 className="font-display text-[32px] leading-tight sm:text-[44px]">{d.title}</h1>
          {d.description && <p className="mt-2 max-w-[36em] leading-relaxed text-dim">{d.description}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-dim">
            <span>
              예산 <b className="text-ink">{won(d.budget)}</b>
            </span>
            <span>
              <b className="tnum text-ink">{fmt(doc.counters.plays ?? 0)}</b>명이 골랐어요
            </span>
            <span>만든 사람 {doc.ownerNickname}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="slip" onClick={share} className="min-h-10 text-[14px]">
              친구에게 보내기
            </Button>
            <a
              {...linkProps({ view: 'result', t: doc.sn })}
              className="inline-flex min-h-10 items-center border-2 border-ink px-4 text-[14px] font-bold hover:bg-ink/8"
            >
              남들은 뭘 샀나
            </a>
            {doc.mine && (
              <a
                {...linkProps({ view: 'edit', t: doc.sn })}
                className="inline-flex min-h-10 items-center px-3 text-[14px] font-bold underline"
              >
                수정
              </a>
            )}
          </div>
          {shareMsg && (
            <p className="mt-2 text-sm" role="status">
              {shareMsg}
            </p>
          )}
        </section>

        <ol className="mt-6 space-y-4">
          {d.categories.map((c) => (
            <CategorySlip
              key={c.id}
              cat={c}
              allowSkip={d.allowSkip}
              picked={picks[c.id]}
              remaining={remaining}
              lastTouched={lastTouched}
              onPick={(o) => choose(c, o)}
            />
          ))}
        </ol>

        <div className="mt-8 border-t-2 border-ink pt-6">
          {error && <Notice>{error}</Notice>}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="ink" onClick={submit} disabled={!complete || submitting} className="min-h-13 px-6 text-[17px]">
              {submitting ? '계산하는 중' : `${won(spent)} 쓰고 결과 보기`}
            </Button>
            {chosen > 0 && (
              <Button variant="line" onClick={() => setPicks({})} disabled={submitting}>
                처음부터 다시
              </Button>
            )}
          </div>
          {!complete && (
            <p className="mt-3 text-[14px] text-dim">
              아직 {missing}개 항목을 안 골랐어요.{d.allowSkip ? ' 필요 없으면 "안 삼"을 고르세요.' : ''}
            </p>
          )}
        </div>
      </main>
    </>
  )
}

function CategorySlip({
  cat,
  allowSkip,
  picked,
  remaining,
  lastTouched,
  onPick,
}: {
  cat: Category
  allowSkip: boolean
  picked: number | undefined
  remaining: number
  lastTouched: string | null
  onPick: (optId: number) => void
}) {
  const current = priceOf(cat, picked)
  // 이 항목에서 쓸 수 있는 돈 = 남은 돈 + 지금 이 항목에 쓴 돈 (바꿔 사기)
  const canSpend = remaining + current
  const opts = [...cat.options.map((o) => ({ ...o })), ...(allowSkip ? [{ id: SKIP, name: '안 삼', price: 0, emoji: undefined }] : [])]
  return (
    <li className="border-2 border-ink bg-slip">
      <div className="flex items-center justify-between gap-3 border-b border-dashed border-rule px-4 py-2.5 sm:px-5">
        <h2 className="flex items-center gap-2 text-[18px] font-bold">
          {cat.emoji && <Emoji emoji={cat.emoji} size="24px" />}
          {cat.name}
        </h2>
        <span className={`tnum text-[14px] ${picked === undefined ? 'text-soft' : 'font-bold'}`}>
          {picked === undefined ? '아직 안 고름' : picked === SKIP ? '안 삼' : `-${won(current)}`}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 p-3 sm:grid-cols-3 sm:p-4 lg:grid-cols-4" role="group" aria-label={`${cat.name} 고르기`}>
        {opts.map((o) => {
          const selected = picked === o.id
          const short = o.price - canSpend
          const afford = short <= 0
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={selected}
              disabled={!afford && !selected}
              onClick={() => onPick(o.id)}
              className={`group relative block text-left disabled:cursor-not-allowed ${
                selected && lastTouched === `${cat.id}:${o.id}` ? 'tag-pop' : ''
              }`}
            >
              <div className={`tag-edge h-full p-[2px] ${afford || selected ? 'bg-ink' : 'bg-ink/25'}`}>
                <div
                  className={`tag-face relative flex h-full min-h-[64px] flex-col justify-center py-2 pr-3 pl-6 ${
                    selected ? 'bg-ink text-slip' : afford ? 'bg-slip group-hover:bg-[#fff1cf]' : 'bg-[#f6efdf] text-ink/45'
                  }`}
                >
                  <span
                    className={`absolute top-1/2 left-[9px] size-[7px] -translate-y-1/2 rounded-full border-2 ${
                      selected ? 'border-note bg-ink' : 'border-ink/60 bg-note/40'
                    }`}
                    aria-hidden
                  />
                  <span className="flex items-start gap-1.5 text-[14px] leading-snug font-bold sm:text-[15px]">
                    {o.emoji && <Emoji emoji={o.emoji} size="18px" className="mt-px" />}
                    <span className="min-w-0 [overflow-wrap:anywhere]">{o.name}</span>
                  </span>
                  <span className={`tnum mt-1 text-[15px] ${selected ? 'text-note' : ''} ${o.id === SKIP ? 'font-normal' : 'font-bold'}`}>
                    {won(o.price)}
                    {!afford && !selected && <span className="ml-1.5 text-[12px] font-normal text-seal">{won(short)} 모자람</span>}
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </li>
  )
}
