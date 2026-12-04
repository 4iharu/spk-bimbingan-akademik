import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Sidebar from './components/Sidebar.jsx'
import Topbar from './components/Topbar.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Dataset from './pages/Dataset.jsx'
import InputData from './pages/InputData.jsx'
import Analysis from './pages/Analysis.jsx'
import Results from './pages/Results.jsx'
import Reports from './pages/Reports.jsx'
import Settings from './pages/Settings.jsx'
import { api } from './services/api.js'

export default function App() {
  const [connected, setConnected] = useState(false)
  useEffect(() => {
    let active = true
    api.health().then(() => active && setConnected(true)).catch(() => active && setConnected(false))
    const timer = window.setInterval(() => api.health().then(() => active && setConnected(true)).catch(() => active && setConnected(false)), 15000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])
  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-area">
        <Topbar connected={connected} />
        <div className="page-container">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dataset" element={<Dataset />} />
            <Route path="/input" element={<InputData />} />
            <Route path="/analysis" element={<Analysis />} />
            <Route path="/results" element={<Results />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
        <footer className="app-footer"><span>© {new Date().getFullYear()} SIBIMA · Sistem Bimbingan Mahasiswa</span><span>Student Academic Guidance System</span></footer>
      </main>
    </div>
  )
}
