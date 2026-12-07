// VITE_MOCK=1 일 때만 동적 import 되는 인메모리 목 API. 운영 빌드에서는 로드되지 않는다.
// 비로그인 상태를 보고 싶으면 콘솔에서 localStorage.setItem('budget-pick:mock-out','1') 후 새로고침.
import seeds from '../seeds/sets.json'
import type { Doc, SetData } from './types'

type Res = { status: number; json: unknown }
const ok = (data: unknown, status = 200): Res => ({ status, json: { success: true, data } })
const fail = (status: number, code: string, message: string): Res => ({
  status,
  json: { success: false, error: { code, message } },
})

const ME = { id: 7, nickname: '가성비요정', profileImageUrl: null, role: 'USER' }
const loggedIn = () => localStorage.getItem('budget-pick:mock-out') !== '1'

/** 예산 안에서 그럴듯하게 고른 플레이를 plays 번 흉내 내 카운터를 만든다 */
function simulate(data: SetData, plays: number, seed: number) {
  let s = seed
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
  const c: Record<string, number> = { plays }
  for (let n = 0; n < plays; n++) {
    let left = data.budget
    const order = [...data.categories].sort(() => rnd() - 0.5)
    for (const cat of order) {
      const affordable = cat.options.filter((o) => o.price <= left)
      const pickNone = data.allowSkip && (affordable.length === 0 || rnd() < 0.12)
      if (pickNone) {
        c[`pick:${cat.id}:none`] = (c[`pick:${cat.id}:none`] ?? 0) + 1
        continue
      }
      const pool = affordable.length ? affordable : [cat.options.reduce((a, b) => (a.price <= b.price ? a : b))]
      const o = pool[Math.floor(Math.pow(rnd(), 0.8) * pool.length)]
      left -= o.price
      c[`pick:${cat.id}:${o.id}`] = (c[`pick:${cat.id}:${o.id}`] ?? 0) + 1
    }
  }
  return c
}

let nextSn = 200
const now = Date.now()
const iso = (minsAgo: number) => new Date(now - minsAgo * 60000).toISOString()
const OWNERS = [
  [3, '월급루팡'],
  [7, ME.nickname],
  [9, '텅장'],
  [11, '지름신'],
  [7, ME.nickname],
  [13, '복학생'],
] as const
const PLAYS = [612, 455, 120, 238, 301, 37]

const docs: Doc[] = (seeds as SetData[]).map((data, i) => ({
  sn: 101 + i,
  data,
  ownerSn: OWNERS[i][0],
  ownerNickname: OWNERS[i][1],
  mine: false,
  counters: simulate(data, PLAYS[i], i + 3),
  createdAt: iso(60 * (40 - i * 6)),
  updatedAt: iso(60 * (40 - i * 6)),
}))

const view = (d: Doc, fields?: string[]): Doc => {
  const mine = loggedIn() && d.ownerSn === ME.id
  const counters = fields ? Object.fromEntries(fields.map((f) => [f, d.counters[f] ?? 0])) : { ...d.counters }
  return { ...d, mine, counters, data: structuredClone(d.data) }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function mockFetch(method: string, path: string, body?: unknown): Promise<Res> {
  await sleep(method === 'GET' ? 160 : 300)
  const url = new URL(path, 'http://mock')
  const p = url.pathname

  if (p === '/auth/me') return loggedIn() ? ok(ME) : fail(401, 'AUTH_REQUIRED', '로그인이 필요합니다.')
  if (p === '/auth/refresh') return loggedIn() ? ok(null) : fail(401, 'AUTH_REQUIRED', '로그인이 필요합니다.')

  const base = '/public/app-data/budget-pick/sets'
  if (!p.startsWith(base)) return fail(404, 'NOT_FOUND', '없는 경로입니다.')
  const rest = p.slice(base.length).split('/').filter(Boolean)

  if (rest.length === 0 && method === 'GET') {
    const sort = url.searchParams.get('sort')
    const page = Number(url.searchParams.get('page') ?? 0)
    const size = Number(url.searchParams.get('size') ?? 20)
    const fields = (url.searchParams.get('fields') ?? '').split(',').filter(Boolean)
    let list = [...docs]
    if (url.searchParams.get('mine') === 'true') {
      if (!loggedIn()) return fail(401, 'AUTH_REQUIRED', '로그인이 필요합니다.')
      list = list.filter((d) => d.ownerSn === ME.id)
    }
    if (sort === 'counter') {
      const f = url.searchParams.get('sortField') ?? 'plays'
      list.sort((a, b) => (b.counters[f] ?? 0) - (a.counters[f] ?? 0))
    } else list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const items = list.slice(page * size, page * size + size).map((d) => view(d, fields))
    return ok({ items, page, size, hasNext: (page + 1) * size < list.length })
  }

  if (rest.length === 0 && method === 'POST') {
    if (!loggedIn()) return fail(401, 'AUTH_REQUIRED', '로그인이 필요합니다.')
    const data = (body as { data: SetData }).data
    const d: Doc = {
      sn: nextSn++,
      data: structuredClone(data),
      ownerSn: ME.id,
      ownerNickname: ME.nickname,
      mine: true,
      counters: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    docs.push(d)
    return ok(view(d), 201)
  }

  const sn = Number(rest[0])
  const doc = docs.find((d) => d.sn === sn)
  if (!doc) return fail(404, 'NOT_FOUND', '게임을 찾을 수 없습니다.')

  if (rest.length === 1) {
    if (method === 'GET') return ok(view(doc))
    if (!loggedIn()) return fail(401, 'AUTH_REQUIRED', '로그인이 필요합니다.')
    if (doc.ownerSn !== ME.id) return fail(403, 'ACCESS_DENIED', '작성자만 수정할 수 있습니다.')
    if (method === 'PUT') {
      doc.data = structuredClone((body as { data: SetData }).data)
      doc.updatedAt = new Date().toISOString()
      return ok(view(doc))
    }
    if (method === 'DELETE') {
      docs.splice(docs.indexOf(doc), 1)
      return { status: 204, json: null }
    }
  }

  if (rest[1] === 'counters' && method === 'POST') {
    const inc = (body as { increments: Record<string, number> }).increments
    if (Object.keys(inc).length > 128) return fail(400, 'INVALID', '필드가 너무 많습니다.')
    for (const [k, v] of Object.entries(inc)) {
      if (!/^[A-Za-z0-9_:.-]{1,64}$/.test(k) || v < 1 || v > 64) return fail(400, 'INVALID', '잘못된 카운터입니다.')
      doc.counters[k] = (doc.counters[k] ?? 0) + v
    }
    return ok({ counters: { ...doc.counters } })
  }

  return fail(405, 'METHOD_NOT_ALLOWED', '지원하지 않는 요청입니다.')
}
