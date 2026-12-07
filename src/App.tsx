import { Header } from './components/Header'
import { EditorPage } from './components/Editor'
import { Home } from './components/Home'
import { MinePage } from './components/Mine'
import { PlayPage } from './components/Play'
import { ResultPage } from './components/Result'
import { Footer } from './components/ui'
import { useRoute } from './lib'

export default function App() {
  const route = useRoute()
  return (
    <>
      <Header />
      {route.view === 'home' && <Home />}
      {route.view === 'play' && <PlayPage key={route.t} sn={route.t} />}
      {route.view === 'result' && <ResultPage key={`${route.t}-${route.p ?? ''}`} sn={route.t} p={route.p} />}
      {route.view === 'new' && <EditorPage key="new" />}
      {route.view === 'edit' && <EditorPage key={`e${route.t}`} sn={route.t} />}
      {route.view === 'mine' && <MinePage />}
      <Footer />
    </>
  )
}
