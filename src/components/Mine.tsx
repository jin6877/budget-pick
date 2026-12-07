import { useEffect, useState } from 'react'
import { deleteSet, listSets } from '../api'
import { linkProps, useAuth } from '../lib'
import type { Doc } from '../types'
import { LoginGate } from './Header'
import { SetCard } from './Home'
import { Button, Loading, Notice } from './ui'

export function MinePage() {
  const auth = useAuth()
  useEffect(() => {
    document.title = '내 게임 — 백만원 게임'
  }, [])
  if (auth.status === 'loading')
    return (
      <main className="mx-auto max-w-5xl px-4 sm:px-6">
        <Loading />
      </main>
    )
  if (auth.status === 'out') return <LoginGate next={{ view: 'mine' }} />
  return <Mine />
}

function Mine() {
  const [items, setItems] = useState<Doc[]>([])
  const [page, setPage] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    listSets('recent', page, { mine: true })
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
  }, [page])

  async function remove(d: Doc) {
    if (!window.confirm(`'${d.data.title}' 게임을 삭제할까요? 사람들이 고른 기록도 함께 사라지고 되돌릴 수 없어요.`)) return
    setBusy(d.sn)
    setError(null)
    try {
      await deleteSet(d.sn)
      setItems((xs) => xs.filter((x) => x.sn !== d.sn))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-t-2 border-ink pt-6">
        <h1 className="font-display text-[34px] leading-tight sm:text-[42px]">내 게임</h1>
        <a {...linkProps({ view: 'new' })} className="border-2 border-ink bg-ink px-4 py-2 font-bold text-slip hover:bg-[#54331c]">
          새로 만들기
        </a>
      </div>
      {error && (
        <div className="mt-5">
          <Notice>{error}</Notice>
        </div>
      )}
      {!loading && items.length === 0 && !error && (
        <p className="py-12 text-dim">아직 만든 게임이 없어요. 예산 하나와 가격표 몇 장이면 바로 만들 수 있어요.</p>
      )}
      <ul className="mt-6 grid gap-4 sm:gap-5 md:grid-cols-2">
        {items.map((d) => (
          <SetCard key={d.sn} doc={d}>
            <div className="flex gap-2 border-t border-dashed border-rule px-4 py-2.5 sm:px-5">
              <a
                {...linkProps({ view: 'edit', t: d.sn })}
                className="inline-flex min-h-10 items-center border-2 border-ink px-3 text-[14px] font-bold hover:bg-ink/8"
              >
                수정
              </a>
              <Button className="min-h-10 px-3 text-[14px]" onClick={() => remove(d)} disabled={busy === d.sn}>
                {busy === d.sn ? '삭제하는 중' : '삭제'}
              </Button>
            </div>
          </SetCard>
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
