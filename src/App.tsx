import RadarPage from './pages/RadarPage'
import LivePage from './pages/LivePage'

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (path === '/live') return <LivePage />
  return <RadarPage />
}
