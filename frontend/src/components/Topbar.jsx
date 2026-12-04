import { useEffect, useRef, useState } from 'react'
import { Bell, CircleHelp, CheckCheck, X, CheckCircle2, AlertCircle, Info } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { getNotifications, markAllNotificationsRead, clearNotifications } from '../services/notifications.js'

const pageTitles = {
  '/': ['Dashboard', 'Ringkasan kondisi dan aktivitas sistem SIBIMA'],
  '/dataset': ['Dataset Mahasiswa', 'Lihat dataset bawaan yang menjadi sumber data penelitian'],
  '/input': ['Input Data Mahasiswa', 'Tambahkan data manual atau unggah file CSV'],
  '/analysis': ['Analisis Metode', 'Pilih alur analisis sesuai kebutuhan pengguna'],
  '/results': ['Hasil Prioritas', 'Lihat hasil klasifikasi dan perangkingan mahasiswa'],
  '/reports': ['Laporan', 'Unduh ringkasan hasil analisis'],
  '/settings': ['Pengaturan', 'Atur bobot, jenis kriteria, dan parameter sistem'],
}

const iconFor = type => type === 'success' ? CheckCircle2 : type === 'error' || type === 'warning' ? AlertCircle : Info
const dateText = value => value ? new Date(value).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) : ''

export default function Topbar({ connected }) {
  const { pathname } = useLocation()
  const [title, subtitle] = pageTitles[pathname] || pageTitles['/']
  const [items, setItems] = useState(getNotifications)
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const timer = useRef(null)
  const panelRef = useRef(null)
  const date = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
  const unread = items.filter(item => !item.read).length

  useEffect(() => {
    const onNew = event => {
      setItems(getNotifications())
      setToast(event.detail || null)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setToast(null), 4200)
    }
    const onUpdate = () => setItems(getNotifications())
    window.addEventListener('sibima:notification', onNew)
    window.addEventListener('sibima:notifications-updated', onUpdate)
    window.addEventListener('storage', onUpdate)
    return () => {
      window.removeEventListener('sibima:notification', onNew)
      window.removeEventListener('sibima:notifications-updated', onUpdate)
      window.removeEventListener('storage', onUpdate)
      window.clearTimeout(timer.current)
    }
  }, [])

  useEffect(() => {
    const onOutside = event => { if (panelRef.current && !panelRef.current.contains(event.target)) setOpen(false) }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  const handleMarkAll = () => { setItems(markAllNotificationsRead()); }
  const handleClear = () => { setItems(clearNotifications()); }
  const handleOpen = () => { setOpen(v => !v); setToast(null) }

  return (
    <header className="topbar">
      <div className="topbar-heading"><div className="eyebrow">SIBIMA · SISTEM BIMBINGAN MAHASISWA</div><h1>{title}</h1><p>{subtitle}</p></div>
      <div className="topbar-actions">
        <div className={`connection-pill ${connected ? 'online' : 'offline'}`}><span />{connected ? 'Server terhubung' : 'Server belum terhubung'}</div>
        <div className="topbar-date">{date}</div>
        <button className="icon-button" title="Bantuan" onClick={() => window.dispatchEvent(new CustomEvent('sibima:notification', { detail: { id: `help-${Date.now()}`, type: 'info', title: 'Bantuan SIBIMA', message: 'Gunakan menu di sebelah kiri untuk membuka Dashboard, Dataset, Input Data, Analisis, Hasil Prioritas, Laporan, dan Pengaturan.', created_at: new Date().toISOString() } }))}><CircleHelp size={18} /></button>
        <div className="notification-anchor" ref={panelRef}>
          <button className={`icon-button notification-button ${open ? 'is-open' : ''}`} title="Notifikasi" aria-label="Buka notifikasi" aria-expanded={open} onClick={handleOpen}><Bell size={18} />{unread > 0 && <span className="notification-count">{unread > 9 ? '9+' : unread}</span>}</button>
          {open && <section className="notification-panel">
            <div className="notification-panel-head"><div><strong>Notifikasi</strong><span>{unread ? `${unread} belum dibaca` : 'Semua sudah dibaca'}</span></div><button type="button" className="notification-action" onClick={handleMarkAll} title="Tandai semua dibaca"><CheckCheck size={15}/></button></div>
            <div className="notification-list">
              {items.length === 0 ? <div className="notification-empty"><Bell size={20}/><strong>Belum ada notifikasi</strong><span>Aktivitas sistem akan muncul di sini.</span></div> : items.slice(0, 12).map(item => {
                const Icon = iconFor(item.type)
                return <div className={`notification-item ${item.read ? '' : 'unread'} ${item.type || 'info'}`} key={item.id}><span className="notification-item-icon"><Icon size={16}/></span><div><strong>{item.title}</strong><p>{item.message}</p><time>{dateText(item.created_at)}</time></div></div>
              })}
            </div>
            {items.length > 0 && <div className="notification-panel-foot"><button type="button" onClick={handleClear}><X size={13}/> Hapus semua notifikasi</button></div>}
          </section>}
        </div>
        <div className="avatar">SB</div>
      </div>
      {toast && <div className={`sibima-toast ${toast.type || 'info'}`} role="status"><span className="toast-symbol">{(() => { const Icon = iconFor(toast.type); return <Icon size={18}/> })()}</span><span><strong>{toast.title}</strong><small>{toast.message}</small></span><button type="button" onClick={() => setToast(null)} aria-label="Tutup notifikasi"><X size={14}/></button></div>}
    </header>
  )
}
