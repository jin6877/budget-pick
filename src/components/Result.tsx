import { useEffect, useMemo, useState } from 'react'
import { absUrl, decodePicks, fmt, josa, linkProps, pct, pickKey, priceOf, shareLink, spentOf, won } from '../lib'
import { SKIP, type Category, type Doc, type Picks } from '../types'
import { useDoc } from './Play'
import { Button, Emoji, Loading, Notice } from './ui'

type Row = { id: number; name: string; emoji?: string; price: number; count: number; share: number }

function catStats(cat: Category, allowSkip: boolean, counters: Record<string, number>) {
  const opts = [...cat.options, ...(allowSkip ? [{ id: SKIP, name: '안 삼', price: 0, emoji: undefined }] : [])]
  const rows = opts.map((o) => ({ ...o, count: counters[pickKey(cat.id, o.id)] ?? 0, share: 0 }))
  const total = rows.reduce((s, r) => s + r.count, 0)
  for (const r of rows) r.share = total ? r.count / total : 0
  return { rows: rows as Row[], total }
}

export function ResultPage({ sn, p }: { sn: number; p?: string }) {
  const { doc, error } = useDoc(sn)
  useEffect(() => {
    if (doc) document.title = `${doc.data.title} 결과 — 백만원 게임`
  }, [doc])
  if (error)
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <Notice>{error}</Notice>
      </main>
    )
  if (!doc)
    return (
      <main className="mx-auto max-w-5xl px-4 sm:px-6">
        <Loading />
      </main>
    )
  return <Result doc={doc} picks={decodePicks(doc.data, p)} p={p} />
}

function Result({ doc, picks, p }: { doc: Doc; picks: Picks | null; p?: string }) {
  const d = doc.data
  const [shareMsg, setShareMsg] = useState<string | null>(null)
  const stats = useMemo(
    () => d.categories.map((c) => ({ cat: c, ...catStats(c, d.allowSkip, doc.counters) })),
    [d, doc.counters],
  )
  const plays = doc.counters.plays ?? 0

  // 나만의 선택: 남들이 가장 적게 고른 내 선택 (5명 이상 모인 항목만)
  const rare = useMemo(() => {
    if (!picks) return null
    let best: { cat: Category; row: Row } | null = null
    for (const s of stats) {
      if (s.total < 5) continue
      const row = s.rows.find((r) => r.id === picks[s.cat.id])
      if (row && (!best || row.share < best.row.share)) best = { cat: s.cat, row }
    }
    return best && best.row.share < 0.34 ? best : null
  }, [picks, stats])

  async function share() {
    if (!picks) return
    const lines = d.categories
      .map((c) => {
        const o = c.options.find((x) => x.id === picks[c.id])
        return `${c.name}: ${o ? `${o.name} (${won(o.price)})` : '안 삼'}`
      })
      .join('\n')
    const text = `[${d.title}] 내 선택\n${lines}\n남은 돈 ${won(d.budget - spentOf(d, picks))}`
    const r = await shareLink(d.title, absUrl({ view: 'result', t: doc.sn, p }), text)
    setShareMsg(r === 'copied' ? '결과와 링크를 복사했어요.' : r === 'failed' ? '복사하지 못했어요.' : null)
  }

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6">
      <p className="border-t-2 border-ink pt-6 text-[14px] text-dim">
        <a {...linkProps({ view: 'play', t: doc.sn })} className="font-bold text-ink underline">
          {d.title}
        </a>
      </p>

      {picks ? (
        <section className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-start">
          <Receipt doc={doc} picks={picks} />
          <div>
            <h1 className="font-display text-[34px] leading-tight sm:text-[44px]">이렇게 샀어요</h1>
            {rare && (
              <p className="mt-3 max-w-[28em] text-[16px] leading-relaxed">
                <b>
                  {rare.cat.name}에서 {rare.row.name}
                </b>
                {josa(rare.row.name, '을', '를')} 고른 사람은 {pct(rare.row.share)}뿐이에요. 남들과 꽤 다른 선택이네요.
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="ink" onClick={share}>
                내 결과 공유하기
              </Button>
              <a
                {...linkProps({ view: 'play', t: doc.sn })}
                className="inline-flex min-h-11 items-center border-2 border-ink bg-slip px-4 font-bold hover:bg-white"
              >
                다시 고르기
              </a>
              <a {...linkProps({ view: 'home' })} className="inline-flex min-h-11 items-center px-3 font-bold underline">
                다른 게임
              </a>
            </div>
            {shareMsg && (
              <p className="mt-2 text-sm" role="status">
                {shareMsg}
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className="mt-4">
          <h1 className="font-display text-[34px] leading-tight sm:text-[44px]">남들은 뭘 샀을까</h1>
          <p className="mt-2 text-dim">직접 골라 보면 내 선택이 표시돼요.</p>
          <a
            {...linkProps({ view: 'play', t: doc.sn })}
            className="mt-4 inline-flex min-h-11 items-center border-2 border-ink bg-ink px-4 font-bold text-slip"
          >
            나도 골라 보기
          </a>
        </section>
      )}

      <section className="mt-12" aria-labelledby="stats-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-ink pb-2">
          <h2 id="stats-h" className="font-display text-[26px] sm:text-[30px]">
            항목별로 많이 산 것
          </h2>
          <p className="text-[14px] text-dim">
            <b className="tnum text-ink">{fmt(plays)}</b>명 기준
          </p>
        </div>
        <div className="mt-5 grid gap-x-8 gap-y-7 md:grid-cols-2">
          {stats.map((s) => (
            <StatBlock key={s.cat.id} cat={s.cat} rows={s.rows} total={s.total} mine={picks?.[s.cat.id]} />
          ))}
        </div>
      </section>
    </main>
  )
}

/** 돈다발 띠지로 묶은 결제 내역 */
function Receipt({ doc, picks }: { doc: Doc; picks: Picks }) {
  const d = doc.data
  const spent = spentOf(d, picks)
  return (
    <div className="grid grid-cols-[2.75rem_1fr] border-2 border-ink bg-slip">
      <div className="flex items-center justify-center bg-ink text-note">
        <span className="font-display text-[20px] whitespace-nowrap [writing-mode:vertical-rl]">{won(d.budget)}</span>
      </div>
      <div className="p-4 sm:p-5">
        <ul className="space-y-2">
          {d.categories.map((c) => {
            const o = c.options.find((x) => x.id === picks[c.id])
            return (
              <li key={c.id} className="flex items-baseline gap-2 text-[15px]">
                <span className="w-[4.5em] shrink-0 text-[13px] text-soft">{c.name}</span>
                <span className={`min-w-0 flex-1 ${o ? 'font-bold' : 'text-soft'}`}>
                  {o?.emoji && <Emoji emoji={o.emoji} size="16px" className="mr-1 align-[-2px]" />}
                  {o ? o.name : '안 삼'}
                </span>
                <span className="tnum shrink-0">{won(priceOf(c, picks[c.id]))}</span>
              </li>
            )
          })}
        </ul>
        <div className="mt-4 space-y-1 border-t-2 border-dashed border-ink/40 pt-3 text-[15px]">
          <p className="flex justify-between">
            <span>쓴 돈</span>
            <span className="tnum font-bold">{won(spent)}</span>
          </p>
          <p className="flex items-baseline justify-between">
            <span>남은 돈</span>
            <span className="tnum font-display text-[26px] leading-none">{won(d.budget - spent)}</span>
          </p>
        </div>
      </div>
    </div>
  )
}

function StatBlock({ cat, rows, total, mine }: { cat: Category; rows: Row[]; total: number; mine?: number }) {
  const top = Math.max(...rows.map((r) => r.share))
  return (
    <div>
      <h3 className="flex items-center gap-2 text-[17px] font-bold">
        {cat.emoji && <Emoji emoji={cat.emoji} size="20px" />}
        {cat.name}
      </h3>
      {total === 0 ? (
        <p className="mt-2 text-[14px] text-dim">아직 고른 사람이 없어요.</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {rows.map((r) => {
            const isMine = mine === r.id
            return (
              <li key={r.id} className={`relative bg-slip ${isMine ? 'border-2 border-ink' : 'border border-ink/25'}`}>
                <div
                  className={`absolute inset-y-0 left-0 ${r.share === top ? 'bg-note' : 'bg-note/50'}`}
                  style={{ width: `${r.share * 100}%` }}
                  aria-hidden
                />
                <div className="relative flex items-center gap-2 px-2.5 py-1.5 text-[14px]">
                  {r.emoji && <Emoji emoji={r.emoji} size="16px" />}
                  <span className={`min-w-0 flex-1 truncate ${r.id === SKIP ? 'text-soft' : ''}`}>
                    {r.name}
                    <span className="ml-1.5 text-[12px] text-soft">{won(r.price)}</span>
                  </span>
                  {isMine && <span className="shrink-0 bg-ink px-1.5 text-[12px] font-bold text-slip">내 선택</span>}
                  <span className="tnum w-[3.2em] shrink-0 text-right font-bold">{pct(r.share)}</span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
