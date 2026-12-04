import { NavLink } from 'react-router-dom'
import {
  Activity, BarChart3, BrainCircuit, ClipboardList, Database, FileSpreadsheet,
  GraduationCap, LayoutDashboard, Settings, SlidersHorizontal, Users,
} from 'lucide-react'

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/dataset', label: 'Dataset Mahasiswa', icon: Database },
  { to: '/input', label: 'Input Data', icon: Users },
  { to: '/analysis', label: 'Analisis Metode', icon: BrainCircuit },
  { to: '/results', label: 'Hasil Prioritas', icon: BarChart3 },
  { to: '/reports', label: 'Laporan', icon: FileSpreadsheet },
  { to: '/settings', label: 'Pengaturan', icon: Settings },
]

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand-lockup">
        <div className="brand-mark"><GraduationCap size={23} /></div>
        <div><strong>SIBIMA</strong><span>Sistem Bimbingan Mahasiswa</span></div>
      </div>
      <div className="sidebar-section-label">MENU UTAMA</div>
      <nav className="side-nav">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Icon size={18} strokeWidth={1.9} /><span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-help-icon"><Activity size={18} /></div>
        <div><strong>Deteksi lebih awal</strong><span>Dukung bimbingan yang terarah.</span></div>
      </div>
      <div className="sidebar-version">SIBIMA · v1.1</div>
    </aside>
  )
}
