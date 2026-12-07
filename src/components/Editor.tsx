import { useEffect, useMemo, useRef, useState } from 'react'
import { createSet, deleteSet, getSet, updateSet } from '../api'
import { linkProps, maxTotal, minTotal, navigate, useAuth, won } from '../lib'
import { LIMITS, type SetData } from '../types'
import { LoginGate } from './Header'
import { Button, Loading, Notice } from './ui'

type OptDraft = { key: string; id?: number; name: string; emoji: string; price: string }
type CatDraft = { key: string; id?: number; name: string; emoji: string; options: OptDraft[] }

let keySeq = 0
const newKey = () => `k${++keySeq}`
const MAX_DOC_BYTES = 64 * 1024
const blankOpt = (): OptDraft => ({ key: newKey(), name: '', emoji: '', price: '' })
const blankCat = (): CatDraft => ({ key: newKey(), name: '', emoji: '', options: [blankOpt(), blankOpt(), blankOpt()] })

const toInt = (s: string) => (/^\d{1,9}$/.test(s.trim()) ? Number(s.trim()) : NaN)

export function EditorPage({ sn }: { sn?: number }) {
  const auth = useAuth()
  if (auth.status === 'loading')
    return (
      <main className="mx-auto max-w-3xl px-4 sm:px-6">
        <Loading />
      </main>
    )
  if (auth.status === 'out') return <LoginGate next={sn ? { view: 'edit', t: sn } : { view: 'new' }} />
  return <Editor sn={sn} />
}

const input =
  'min-h-11 border-2 border-ink/70 bg-white px-3 py-2 text-[15px] placeholder:text-soft/60 focus-visible:border-ink focus-visible:outline-offset-0'

function Editor({ sn }: { sn?: number }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [budget, setBudget] = useState('100')
  const [allowSkip, setAllowSkip] = useState(true)
  const [cats, setCats] = useState<CatDraft[]>(() => (sn ? [] : [blankCat(), blankCat(), blankCat()]))
  const [loading, setLoading] = useState(!!sn)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const maxId = useRef(0)

  useEffect(() => {
    document.title = sn ? '게임 수정 — 백만원 게임' : '게임 만들기 — 백만원 게임'
    if (!sn) return
    let alive = true
    getSet(sn)
      .then((d) => {
        if (!alive) return
        if (!d.mine) {
          setLoadError('내가 만든 게임만 수정할 수 있어요.')
          return
        }
        const x = d.data
        setTitle(x.title)
        setDescription(x.description ?? '')
        setBudget(String(x.budget))
        setAllowSkip(x.allowSkip)
        // 통계 키가 id 기준이라 기존 id 를 그대로 두고, 새 항목은 최댓값 다음 번호를 받는다
        maxId.current = Math.max(0, ...x.categories.flatMap((c) => [c.id, ...c.options.map((o) => o.id)]))
        setCats(
          x.categories.map((c) => ({
            key: newKey(),
            id: c.id,
            name: c.name,
            emoji: c.emoji ?? '',
            options: c.options.map((o) => ({ key: newKey(), id: o.id, name: o.name, emoji: o.emoji ?? '', price: String(o.price) })),
          })),
        )
      })
      .catch((e: Error) => alive && setLoadError(e.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [sn])

  const patchCat = (key: string, p: Partial<CatDraft>) => setCats((cs) => cs.map((c) => (c.key === key ? { ...c, ...p } : c)))
  const patchOpt = (ck: string, ok: string, p: Partial<OptDraft>) =>
    setCats((cs) => cs.map((c) => (c.key === ck ? { ...c, options: c.options.map((o) => (o.key === ok ? { ...o, ...p } : o)) } : c)))
  const moveCat = (i: number, dir: -1 | 1) =>
    setCats((cs) => {
      const j = i + dir
      if (j < 0 || j >= cs.length) return cs
      const next = [...cs]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })

  // 검증 + 저장할 데이터 조립 (id 는 저장 시점에 부여)
  const check = useMemo(() => {
    const problems: string[] = []
    const b = toInt(budget)
    if (!title.trim()) problems.push('제목을 적어 주세요.')
    if (!Number.isFinite(b) || b < 1 || b > LIMITS.maxBudget) problems.push(`예산은 1만원 ~ ${won(LIMITS.maxBudget)} 사이 숫자로 적어 주세요.`)
    if (cats.length < LIMITS.minCategories) problems.push(`항목은 ${LIMITS.minCategories}개 이상이어야 해요.`)
    let badCat = false
    let badOpt = false
    let badPrice = false
    for (const c of cats) {
      if (!c.name.trim()) badCat = true
      if (c.options.length < LIMITS.minOptions) badOpt = true
      for (const o of c.options) {
        if (!o.name.trim()) badOpt = true
        const p = toInt(o.price)
        if (!Number.isFinite(p) || p < 0 || p > LIMITS.maxPrice) badPrice = true
      }
    }
    if (badCat) problems.push('이름이 빈 항목이 있어요.')
    if (badOpt) problems.push(`항목마다 이름 있는 선택지가 ${LIMITS.minOptions}개 이상 필요해요.`)
    if (badPrice) problems.push('가격은 0 이상 정수(만원)로 적어 주세요.')
    const shape = {
      allowSkip,
      categories: cats.map((c) => ({
        id: 0,
        name: c.name,
        options: c.options.map((o) => ({ id: 0, name: o.name, price: toInt(o.price) || 0 })),
      })),
    }
    const lo = minTotal(shape)
    const hi = maxTotal(shape)
    if (Number.isFinite(b) && !badPrice && lo > b) problems.push(`가장 싸게 사도 ${won(lo)}이라 예산을 넘어요. 예산을 늘리거나 "안 삼"을 허용해 주세요.`)
    return { problems, lo, hi, b }
  }, [title, budget, allowSkip, cats])

  function build(): SetData {
    let next = maxId.current
    const data: SetData = {
      title: title.trim(),
      ...(description.trim() ? { description: description.trim() } : {}),
      budget: check.b,
      allowSkip,
      categories: cats.map((c) => ({
        id: c.id ?? ++next,
        name: c.name.trim(),
        ...(c.emoji.trim() ? { emoji: c.emoji.trim() } : {}),
        options: c.options.map((o) => ({
          id: o.id ?? ++next,
          name: o.name.trim(),
          price: toInt(o.price),
          ...(o.emoji.trim() ? { emoji: o.emoji.trim() } : {}),
        })),
      })),
    }
    return data
  }

  async function save() {
    if (check.problems.length || saving) return
    const data = build()
    if (new TextEncoder().encode(JSON.stringify(data)).length > MAX_DOC_BYTES) {
      setError('내용이 너무 길어요. 설명이나 선택지 이름을 줄여 주세요.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const doc = sn ? await updateSet(sn, data) : await createSet(data)
      navigate({ view: 'play', t: doc.sn }, { replace: true })
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
    }
  }

  async function remove() {
    if (!sn) return
    if (!window.confirm('이 게임을 삭제할까요? 사람들이 고른 기록도 함께 사라지고 되돌릴 수 없어요.')) return
    setSaving(true)
    try {
      await deleteSet(sn)
      navigate({ view: 'mine' }, { replace: true })
    } catch (e) {
      setError((e as Error).message)
      setSaving(false)
    }
  }

  if (loading)
    return (
      <main className="mx-auto max-w-3xl px-4 sm:px-6">
        <Loading />
      </main>
    )
  if (loadError)
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Notice>{loadError}</Notice>
        <a {...linkProps({ view: 'mine' })} className="mt-6 inline-block font-bold underline">
          내 게임으로
        </a>
      </main>
    )

  const ratio = check.b > 0 ? check.hi / check.b : 0

  return (
    <main className="mx-auto max-w-3xl px-4 sm:px-6">
      <h1 className="border-t-2 border-ink pt-6 font-display text-[34px] leading-tight sm:text-[42px]">
        {sn ? '게임 고치기' : '게임 만들기'}
      </h1>
      <p className="mt-2 text-dim">예산을 정하고, 항목마다 가격이 다른 선택지를 붙이세요. 가격은 만원 단위예요.</p>

      <section className="mt-6 space-y-4 border-2 border-ink bg-slip p-4 sm:p-5">
        <label className="block">
          <span className="text-[14px] font-bold">제목</span>
          <input
            className={`${input} mt-1 w-full`}
            value={title}
            maxLength={LIMITS.title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="100만원으로 내 인생 만들기"
          />
        </label>
        <label className="block">
          <span className="text-[14px] font-bold">설명 (선택)</span>
          <textarea
            className={`${input} mt-1 min-h-20 w-full`}
            value={description}
            maxLength={LIMITS.description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="어떤 게임인지 한두 줄로"
          />
        </label>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <label className="block">
            <span className="text-[14px] font-bold">예산</span>
            <span className="mt-1 flex items-center gap-2">
              <input
                className={`${input} tnum w-32 text-right`}
                inputMode="numeric"
                value={budget}
                onChange={(e) => setBudget(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
              />
              <span className="font-bold">만원</span>
            </span>
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" className="size-5 accent-[#3b2313]" checked={allowSkip} onChange={(e) => setAllowSkip(e.target.checked)} />
            <span className="text-[15px]">항목마다 "안 삼(0원)" 허용</span>
          </label>
        </div>
      </section>

      <ol className="mt-6 space-y-4">
        {cats.map((c, i) => (
          <li key={c.key} className="border-2 border-ink bg-slip">
            <div className="flex flex-wrap items-center gap-2 border-b border-dashed border-rule p-3 sm:p-4">
              <input
                aria-label="항목 이모지"
                className={`${input} w-14 shrink-0 px-1 text-center`}
                value={c.emoji}
                maxLength={LIMITS.emoji}
                placeholder="🚗"
                onChange={(e) => patchCat(c.key, { emoji: e.target.value })}
              />
              <input
                aria-label="항목 이름"
                className={`${input} min-w-0 flex-1 font-bold`}
                value={c.name}
                maxLength={LIMITS.categoryName}
                placeholder="항목 이름 (예: 차)"
                onChange={(e) => patchCat(c.key, { name: e.target.value })}
              />
              <div className="flex gap-1">
                <IconBtn label="위로" onClick={() => moveCat(i, -1)} disabled={i === 0}>
                  ↑
                </IconBtn>
                <IconBtn label="아래로" onClick={() => moveCat(i, 1)} disabled={i === cats.length - 1}>
                  ↓
                </IconBtn>
                <IconBtn
                  label="항목 삭제"
                  onClick={() => setCats((cs) => cs.filter((x) => x.key !== c.key))}
                  disabled={cats.length <= LIMITS.minCategories}
                >
                  ✕
                </IconBtn>
              </div>
            </div>
            <ul className="space-y-2 p-3 sm:p-4">
              {c.options.map((o) => (
                <li key={o.key} className="flex items-center gap-2">
                  <input
                    aria-label="선택지 이모지"
                    className={`${input} w-12 shrink-0 px-1 text-center sm:w-14`}
                    value={o.emoji}
                    maxLength={LIMITS.emoji}
                    placeholder="🙂"
                    onChange={(e) => patchOpt(c.key, o.key, { emoji: e.target.value })}
                  />
                  <input
                    aria-label="선택지 이름"
                    className={`${input} min-w-0 flex-1`}
                    value={o.name}
                    maxLength={LIMITS.optionName}
                    placeholder="선택지 (예: 중고 경차)"
                    onChange={(e) => patchOpt(c.key, o.key, { name: e.target.value })}
                  />
                  <span className="flex shrink-0 items-center gap-1">
                    <input
                      aria-label="가격(만원)"
                      className={`${input} tnum w-[4.5rem] text-right sm:w-24`}
                      inputMode="numeric"
                      value={o.price}
                      placeholder="0"
                      onChange={(e) => patchOpt(c.key, o.key, { price: e.target.value.replace(/[^\d]/g, '').slice(0, 6) })}
                    />
                    <span className="text-[13px]">만</span>
                  </span>
                  <IconBtn
                    label="선택지 삭제"
                    onClick={() => patchCat(c.key, { options: c.options.filter((x) => x.key !== o.key) })}
                    disabled={c.options.length <= LIMITS.minOptions}
                  >
                    ✕
                  </IconBtn>
                </li>
              ))}
              {c.options.length < LIMITS.maxOptions && (
                <li>
                  <button
                    type="button"
                    onClick={() => patchCat(c.key, { options: [...c.options, blankOpt()] })}
                    className="min-h-10 px-1 text-[14px] font-bold underline"
                  >
                    선택지 추가
                  </button>
                </li>
              )}
            </ul>
          </li>
        ))}
      </ol>
      {cats.length < LIMITS.maxCategories && (
        <Button variant="slip" className="mt-4" onClick={() => setCats((cs) => [...cs, blankCat()])}>
          항목 추가 ({cats.length}/{LIMITS.maxCategories})
        </Button>
      )}

      {/* 밸런스 미리보기 */}
      <section className="mt-8 border-2 border-ink bg-ink p-4 text-slip sm:p-5" aria-live="polite">
        <p className="text-[14px] text-note">밸런스</p>
        <p className="mt-1 text-[15px] leading-relaxed">
          가장 싸게 사면 <b className="tnum">{won(check.lo)}</b>, 전부 제일 비싼 걸 사면 <b className="tnum">{won(check.hi)}</b>
          {ratio > 0 && <> (예산의 {ratio.toFixed(1)}배)</>}.
        </p>
        {ratio > 0 && ratio <= 1 && <p className="mt-1 text-[14px] text-note">다 사도 예산이 남아서 고민할 게 없어요. 가격을 올려 보세요.</p>}
        {ratio > 1 && ratio < 1.6 && <p className="mt-1 text-[14px] text-note">조금만 포기하면 다 살 수 있어요. 예산의 2~3배쯤이 재밌어요.</p>}
      </section>

      <div className="mt-6 space-y-3">
        {check.problems.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-[14px] text-dim">
            {check.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {error && <Notice>{error}</Notice>}
        <div className="flex flex-wrap gap-2">
          <Button variant="ink" onClick={save} disabled={saving || check.problems.length > 0} className="min-h-12 px-6">
            {saving ? '저장하는 중' : sn ? '고친 내용 저장' : '게임 올리기'}
          </Button>
          {sn && (
            <Button variant="line" onClick={remove} disabled={saving}>
              삭제
            </Button>
          )}
        </div>
      </div>
    </main>
  )
}

function IconBtn({
  label,
  children,
  ...rest
}: { label: string; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className="inline-flex size-10 shrink-0 items-center justify-center border-2 border-ink/50 text-[15px] font-bold hover:border-ink disabled:opacity-30"
    >
      {children}
    </button>
  )
}

