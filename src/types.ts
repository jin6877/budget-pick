/** 가격 단위는 전부 '만원' 정수 */
export interface Option {
  id: number
  name: string
  price: number
  emoji?: string
}

export interface Category {
  id: number
  name: string
  emoji?: string
  options: Option[]
}

export interface SetData {
  title: string
  description?: string
  /** 예산(만원) */
  budget: number
  /** true 면 항목마다 '안 삼(0원)' 선택지를 준다 */
  allowSkip: boolean
  categories: Category[]
}

export interface Doc {
  sn: number
  data: SetData
  ownerSn: number
  ownerNickname: string
  mine: boolean
  counters: Record<string, number>
  createdAt: string
  updatedAt: string
}

export interface PageResult {
  items: Doc[]
  page: number
  size: number
  hasNext: boolean
}

export interface Me {
  id: number
  nickname: string
  profileImageUrl: string | null
  role: string
}

export const LIMITS = {
  title: 60,
  description: 200,
  categoryName: 20,
  optionName: 30,
  emoji: 16,
  minCategories: 3,
  maxCategories: 12,
  minOptions: 2,
  maxOptions: 5,
  maxBudget: 100000, // 10억
  maxPrice: 100000,
} as const

/** 선택 결과: 항목 id → 선택지 id (0 = 안 삼) */
export type Picks = Record<number, number>

export const SKIP = 0
