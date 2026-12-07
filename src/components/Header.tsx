import { loginUrl } from '../api'
import { APP_BASE, linkProps, routeHref, useAuth, type Route } from '../lib'

export function Header() {
  const auth = useAuth()
  return (
    <header className="mx-auto max-w-5xl px-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-5 pb-3">
        <a {...linkProps({ view: 'home' })} className="flex items-baseline gap-2">
          <span className="font-display text-[26px] leading-none sm:text-[30px]">백만원 게임</span>
          <span className="text-xs font-bold text-dim">BRAG</span>
        </a>
        <nav className="flex items-center gap-1 text-[15px] font-bold sm:gap-2" aria-label="주요 메뉴">
          <a {...linkProps({ view: 'mine' })} className="px-2 py-2 hover:underline">
            내 게임
          </a>
          <a {...linkProps({ view: 'new' })} className="border-2 border-ink bg-slip px-3 py-1.5 hover:bg-white">
            만들기
          </a>
          {auth.status === 'out' && (
            <a href={loginUrl(APP_BASE + window.location.search)} className="px-2 py-2 underline">
              로그인
            </a>
          )}
          {auth.status === 'in' && (
            <span className="hidden max-w-[10em] truncate px-2 text-sm font-normal text-dim sm:inline" title={auth.me.nickname}>
              {auth.me.nickname}
            </span>
          )}
        </nav>
      </div>
    </header>
  )
}

export function LoginGate({ next: nextRoute }: { next: Route }) {
  const next = routeHref(nextRoute)
  return (
    <main className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <p className="font-display text-3xl leading-tight">BRAG 계정이 필요해요</p>
      <p className="mt-3 text-dim">
        {nextRoute.view !== 'mine'
          ? '게임을 만들거나 고치려면 로그인해 주세요. 플레이는 로그인 없이도 됩니다.'
          : '내가 만든 게임을 보려면 로그인해 주세요.'}
      </p>
      <button
        type="button"
        onClick={() => (window.location.href = loginUrl(next))}
        className="mt-6 min-h-12 border-2 border-ink bg-ink px-5 font-bold text-slip hover:bg-[#54331c]"
      >
        BRAG 계정으로 로그인
      </button>
    </main>
  )
}
