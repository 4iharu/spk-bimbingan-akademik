import { useEffect, useState } from 'react'
import { Activity, Database, GraduationCap, Layers3, ArrowUpRight, BrainCircuit, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, readStorage, STORAGE_KEYS } from '../services/api.js'
import StatCard from '../components/StatCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import './Dashboard.css'

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [latest, setLatest] = useState(() => readStorage(STORAGE_KEYS.latestResult, null))
  const [error, setError] = useState('')
  useEffect(() => {
    api.dashboard().then(setData).catch((e) => setError(e.message))
    api.health().catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    const refresh = () => setLatest(readStorage(STORAGE_KEYS.latestResult, null))
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  const distribution = data?.label_distribution || []
  const maxCount = Math.max(1, ...distribution.map((v) => v.count))
  return (
    <div className="dashboard-page">
      <div className="welcome-banner">
        <div className="welcome-copy"><span className="welcome-kicker">SELAMAT DATANG DI SIBIMA</span><h2>Kenali risiko, tentukan<br /><em>prioritas bimbingan.</em></h2><p>Sistem membantu mengidentifikasi kondisi akademik mahasiswa dan menyusun urutan prioritas pendampingan secara lebih terstruktur.</p><div className="welcome-actions"><Link to="/analysis" className="btn btn-white">Mulai Analisis <ArrowUpRight size={14} /></Link><Link to="/dataset" className="welcome-link">Lihat dataset <ChevronRight size={14} /></Link></div></div>
        <div className="welcome-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-circle"><GraduationCap size={58} /></div><div className="art-tag tag-top"><Activity size={14}/> Early warning</div><div className="art-tag tag-bottom"><BrainCircuit size={14}/> Naive Bayes + TOPSIS</div></div>
      </div>
      {error && <div className="error-message">Backend belum dapat diakses: {error}. Jalankan backend terlebih dahulu.</div>}
      <div className="stat-grid">
        <StatCard label="Total Dataset Bawaan" value={data ? data.dataset_rows.toLocaleString('id-ID') : '—'} hint="Data mahasiswa tersedia" icon={Database} tone="blue" />
        <StatCard label="Atribut Prediktor" value={data?.feature_count ?? '—'} hint="Variabel akademik dan nonakademik · IPS Tren tidak digunakan" icon={Layers3} tone="cyan" />
        <StatCard label="Kelas Status" value={data?.target_count ?? '—'} hint="Nilai label pada dataset" icon={GraduationCap} tone="violet" />
        <StatCard label="Alternatif Analisis Terakhir" value={latest?.alternative_count?.toLocaleString('id-ID') ?? '—'} hint={latest ? 'Hasil tersimpan di browser ini' : 'Belum ada analisis'} icon={Activity} tone="green" />
      </div>
      <div className="dashboard-grid">
        <section className="card distribution-card">
          <div className="card-header"><div><h3>Distribusi Status Kelulusan</h3><p>Jumlah data berdasarkan label pada dataset bawaan</p></div><span className="pill pill-blue">100.000 data</span></div>
          <div className="card-body">
            {distribution.length ? <div className="distribution-list">{distribution.map((item, i) => <div className="distribution-row" key={item.label}><div className="distribution-label"><span className={`legend-dot dot-${i}`} /> <strong>Status {item.label}</strong><span>{item.count.toLocaleString('id-ID')} data</span></div><div className="metric-bar"><span style={{ width: `${item.count / maxCount * 100}%` }} /></div></div>)}</div> : <div className="loading">Memuat distribusi dataset…</div>}
            <div className="notice warning distribution-note"><strong>Perhatian:</strong> arti label 0 dan 1 sebagai tepat waktu/tidak tepat waktu perlu dipastikan dari sumber dataset. Pilihan kelas berisiko disediakan di halaman analisis.</div>
          </div>
        </section>
        <section className="card quick-card">
          <div className="card-header"><div><h3>Akses Cepat</h3><p>Lanjutkan ke fitur utama sistem</p></div></div>
          <div className="card-body quick-actions">
            <Link to="/input" className="quick-action"><div className="quick-icon icon-cyan"><GraduationCap size={18}/></div><div><strong>Input Data Mahasiswa</strong><span>Input manual atau unggah CSV</span></div><ChevronRight size={16}/></Link>
            <Link to="/analysis" className="quick-action"><div className="quick-icon icon-blue"><BrainCircuit size={18}/></div><div><strong>Jalankan Analisis</strong><span>Pilih Naive Bayes + TOPSIS atau TOPSIS</span></div><ChevronRight size={16}/></Link>
            <Link to="/results" className="quick-action"><div className="quick-icon icon-green"><Activity size={18}/></div><div><strong>Lihat Hasil Prioritas</strong><span>Tinjau hasil analisis terakhir</span></div><ChevronRight size={16}/></Link>
          </div>
        </section>
      </div>
      <section className="card last-analysis-card"><div className="card-header"><div><h3>Analisis Terakhir</h3><p>Ringkasan hasil analisis pada browser ini</p></div><Link to="/results" className="text-link">Lihat detail <ChevronRight size={13}/></Link></div><div className="card-body">{latest ? <div className="last-analysis-summary"><div><span className="summary-label">Metode</span><strong>{latest.mode === 'hybrid' ? 'Naive Bayes + TOPSIS' : 'TOPSIS saja'}</strong></div><div><span className="summary-label">Jumlah alternatif</span><strong>{latest.alternative_count?.toLocaleString('id-ID')}</strong></div><div><span className="summary-label">Waktu analisis</span><strong>{latest.created_at ? new Date(latest.created_at).toLocaleString('id-ID') : '—'}</strong></div></div> : <EmptyState title="Belum ada analisis" message="Pilih metode analisis untuk mulai memproses data mahasiswa."/>}</div></section>
    </div>
  )
}
