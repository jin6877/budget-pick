import { useState, type ReactNode } from 'react'

/**
 * 이모지를 기기 폰트가 아니라 Twemoji 이미지(CC-BY 4.0)로 그린다.
 * 기기마다 지원하는 이모지 버전이 달라(예: 🫘 는 구형 기기에서 빈칸) 화면이 갈리는 것을 막는다.
 * 이미지를 못 받으면 기기 폰트 글자로 폴백.
 */
const TWEMOJI_BASE = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/'
function twemojiUrl(emoji: string) {
  const s = emoji.includes('‍') ? emoji : emoji.replace(/️/g, '')
  const cps = [...s].map((c) => c.codePointAt(0)!.toString(16))
  return cps.length ? `${TWEMOJI_BASE}${cps.join('-')}.svg` : null
}

export function Emoji({ emoji, size, className = '' }: { emoji: string; size: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  const src = twemojiUrl(emoji)
  if (!src || failed)
    return (
      <span
        aria-hidden
        className={`inline-block text-center leading-none select-none ${className}`}
        style={{ fontSize: size, width: size, fontFamily: '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif' }}
      >
        {emoji}
      </span>
    )
  return (
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      onError={() => setFailed(true)}
      className={`inline-block shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    />
  )
}

/**
 * 예산을 지폐 10장으로 나눠 보여준다. 쓴 만큼 오른쪽부터 지폐가 빠진다.
 * remaining/budget 비율만 쓰므로 예산 크기와 무관하게 항상 10장.
 */
export function Bills({
  remaining,
  budget,
  className = '',
  billClass = 'h-7',
  onLight = false,
}: {
  remaining: number
  budget: number
  className?: string
  billClass?: string
  /** 마리골드 바탕 위에 둘 때: 지폐에 잉크 테두리를 둘러 바탕과 구분 */
  onLight?: boolean
}) {
  const unit = budget / 10
  return (
    <div className={`grid grid-cols-10 gap-[5%] ${className}`} aria-hidden>
      {Array.from({ length: 10 }, (_, i) => {
        const fill = unit > 0 ? Math.max(0, Math.min(1, (remaining - i * unit) / unit)) : 0
        return (
          <div key={i} className={`relative border ${onLight ? 'border-ink bg-slip/40' : 'border-dashed border-note/55'} ${billClass}`}>
            <div
              className="bill absolute inset-y-0 left-0 border-r border-ink/40 transition-[width] duration-300 ease-out"
              style={{ width: `${fill * 100}%`, borderRightWidth: fill > 0 && fill < 1 ? 1 : 0 }}
            />
          </div>
        )
      })}
    </div>
  )
}

export function Button({
  children,
  variant = 'line',
  className = '',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'ink' | 'line' | 'slip' }) {
  const v = {
    ink: 'bg-ink text-slip border-ink hover:bg-[#54331c]',
    slip: 'bg-slip text-ink border-ink hover:bg-white',
    line: 'bg-transparent text-ink border-ink hover:bg-ink/8',
  }[variant]
  return (
    <button
      {...rest}
      className={`inline-flex min-h-11 items-center justify-center gap-2 border-2 px-4 py-2 text-[15px] font-bold disabled:cursor-not-allowed disabled:opacity-45 ${v} ${className}`}
    >
      {children}
    </button>
  )
}

export function Notice({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`border-l-4 bg-slip px-3 py-2 text-sm ${tone === 'error' ? 'border-seal text-seal' : 'border-ink'}`}
    >
      {children}
    </p>
  )
}

export function Loading({ label = '불러오는 중' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-16 text-dim" role="status">
      <span className="bill inline-block h-4 w-8 animate-pulse border border-ink motion-reduce:animate-none" aria-hidden />
      {label}
    </div>
  )
}

export function Footer() {
  return (
    <footer className="mx-auto mt-16 max-w-5xl px-4 pb-6 text-xs text-dim sm:px-6">
      <p>
        이모지 그래픽:{' '}
        <a className="underline" href="https://github.com/jdecked/twemoji" target="_blank" rel="noopener noreferrer">
          Twemoji
        </a>{' '}
        (CC-BY 4.0). 게임 속 가격은 재미를 위한 설정이에요.
      </p>
    </footer>
  )
}
