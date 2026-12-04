import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BrainCircuit, Download, Info, Medal, Trophy, Search, X, ArrowDownUp } from 'lucide-react'
import { readStorage, STORAGE_KEYS } from '../services/api.js'
import EmptyState from '../components/EmptyState.jsx'
import './Results.css'

const fmt = (value, digits = 4) => typeof value === 'number' ? value.toLocaleString('id-ID', { maximumFractionDigits: digits }) : value ?? '—'
export default function Results() {
  const result = useMemo(() => readStorage(STORAGE_KEYS.latestResult, null), [])
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('rank_asc')
  const pageSize = 20
  if (!result) return <div className="results-page"><div className="page-intro"><div><h2>Hasil Analisis</h2><p>Hasil klasifikasi dan perangkingan mahasiswa.</p></div></div><section className="card"><EmptyState title="Belum ada hasil analisis" message="Jalankan analisis terlebih dahulu untuk melihat hasil prioritas bimbingan." /><div className="empty-action"><Link to="/analysis" className="btn btn-primary">Mulai Analisis</Link></div></section></div>
  const allRows = result.results || []
  const query = search.trim().toLocaleLowerCase('id-ID')
  const filteredRows = allRows.filter(row => (row['Nama Mahasiswa'] || '').toLocaleLowerCase('id-ID').includes(query)).sort((a, b) => {
    const byName = (a['Nama Mahasiswa'] || '').localeCompare(b['Nama Mahasiswa'] || '', 'id', { sensitivity: 'base' })
    switch (sortBy) {
      case 'name_asc': return byName
      case 'name_desc': return -byName
      case 'preference_asc': return Number(a['Nilai Preferensi'] || 0) - Number(b['Nilai Preferensi'] || 0)
      case 'recent': return new Date(b.added_at || 0).getTime() - new Date(a.added_at || 0).getTime()
      case 'rank_asc': return Number(a['Peringkat TOPSIS']) - Number(b['Peringkat TOPSIS'])
      case 'rank_desc': return Number(b['Peringkat TOPSIS']) - Number(a['Peringkat TOPSIS'])
      case 'preference_desc': return Number(b['Nilai Preferensi'] || 0) - Number(a['Nilai Preferensi'] || 0)
      default: return Number(a['Peringkat TOPSIS']) - Number(b['Peringkat TOPSIS'])
    }
  })
  const pages = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const rows = filteredRows.slice((page - 1) * pageSize, page * pageSize)
  const modeName = result.mode === 'hybrid' ? 'Naive Bayes + TOPSIS' : 'TOPSIS saja'
  const high = result.priority_summary?.Tinggi || 0
  const medium = result.priority_summary?.Sedang || 0
  const low = result.priority_summary?.Rendah || 0
  const exportCSV = () => {
    const headers = Object.keys(allRows[0] || {})
    const csv = [headers.join(','), ...allRows.map(row => headers.map(h => {
      const v = row[h] ?? ''
      return `"${String(v).replaceAll('"', '""')}"`
    }).join(','))].join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `hasil-prioritas-${result.id}.csv`; a.click(); URL.revokeObjectURL(url)
  }
  return (
    <div className="results-page">
      <div className="page-intro"><div><h2>Hasil Prioritas Bimbingan</h2><p>Ringkasan hasil analisis dan urutan mahasiswa berdasarkan nilai preferensi TOPSIS.</p></div><button className="btn btn-primary" onClick={exportCSV}><Download size={14} /> Unduh Hasil CSV</button></div>
      <div className="result-overview"><div className="result-overview-main"><div className="result-main-icon"><Trophy size={23} /></div><div><span>METODE YANG DIGUNAKAN</span><strong>{modeName}</strong><small>{result.source_note} · {result.created_at ? new Date(result.created_at).toLocaleString('id-ID') : ''}</small></div></div><div className="result-overview-count"><span>Total alternatif TOPSIS</span><strong>{result.alternative_count?.toLocaleString('id-ID')}</strong></div></div>
      <div className="stat-grid result-stat-grid"><div className="stat-card"><div className="stat-icon green"><Medal size={19} /></div><div className="stat-content"><span>Prioritas Tinggi</span><strong>{high.toLocaleString('id-ID')}</strong><small>Perlu perhatian lebih awal</small></div></div><div className="stat-card"><div className="stat-icon cyan"><Medal size={19} /></div><div className="stat-content"><span>Prioritas Sedang</span><strong>{medium.toLocaleString('id-ID')}</strong><small>Perlu dijadwalkan bimbingan</small></div></div><div className="stat-card"><div className="stat-icon violet"><Medal size={19} /></div><div className="stat-content"><span>Prioritas Rendah</span><strong>{low.toLocaleString('id-ID')}</strong><small>Pemantauan berkala</small></div></div><div className="stat-card"><div className="stat-icon blue"><BrainCircuit size={19} /></div><div className="stat-content"><span>Kategori Risiko</span><strong>{result.mode === 'hybrid' ? Object.values(result.risk_summary || {}).reduce((a, b) => a + b, 0).toLocaleString('id-ID') : '—'}</strong><small>{result.mode === 'hybrid' ? 'Mahasiswa risiko sedang/tinggi' : 'Naive Bayes tidak digunakan'}</small></div></div></div>
      {result.model_metrics && <section className="card model-metrics-card"><div className="card-header"><div><h3>Evaluasi Model Naive Bayes</h3><p>Evaluasi pada data uji dari dataset pelatihan terpilih.</p></div><span className="pill pill-blue">80:20 · random_state 42</span></div><div className="card-body"><div className="model-metric-row"><div className="accuracy-box"><span>Akurasi</span><strong>{(result.model_metrics.accuracy * 100).toFixed(2).replace('.', ',')}%</strong><div className="metric-bar"><span style={{ width: `${result.model_metrics.accuracy * 100}%` }} /></div></div><div className="split-box"><span>Data latih</span><strong>{result.model_metrics.train_count.toLocaleString('id-ID')}</strong></div><div className="split-box"><span>Data uji</span><strong>{result.model_metrics.test_count.toLocaleString('id-ID')}</strong></div></div><div className="confusion-table"><strong>Confusion Matrix</strong><table><thead><tr><th>Aktual \ Prediksi</th>{result.model_metrics.labels.map(v => <th key={v}>Status {v}</th>)}</tr></thead><tbody>{result.model_metrics.confusion_matrix.map((r, i) => <tr key={i}><td>Status {result.model_metrics.labels[i]}</td>{r.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody></table></div><div className="class-metrics">{result.model_metrics.per_class.map(item => <div key={item.class}><strong>Status {item.class}</strong><span>Precision {(item.precision * 100).toFixed(1)}%</span><span>Recall {(item.recall * 100).toFixed(1)}%</span><span>F1 {(item.f1 * 100).toFixed(1)}%</span></div>)}</div></div></section>}
      <section className="card results-table-card">
        <div className="card-header"><div><h3>Peringkat Mahasiswa</h3><p>Cari berdasarkan nama dan urutkan hasil prioritas sesuai kebutuhan.</p></div><span className="pill pill-green">{filteredRows.length.toLocaleString('id-ID')} hasil cocok</span></div>
        {result.truncated && <div className="notice warning results-truncated"><Info size={13} /> Hasil lengkap berisi lebih dari 1.000 alternatif. Tabel dan unduhan ini menampilkan 1.000 peringkat teratas.</div>}
        <div className="table-search-row results-controls"><div className="search-input-wrap"><Search size={15} /><input type="search" placeholder="Cari nama mahasiswa saja…" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} /><button type="button" className="search-clear" onClick={() => { setSearch(''); setPage(1) }} aria-label="Hapus pencarian"><X size={13} /></button></div><label className="sort-control"><ArrowDownUp size={14}/><span>Urutkan</span><select value={sortBy} onChange={e => { setSortBy(e.target.value); setPage(1) }} className="sort-select"><option value="rank_asc">Peringkat terbaik</option><option value="rank_desc">Peringkat terendah</option><option value="name_asc">Nama A–Z</option><option value="name_desc">Nama Z–A</option><option value="preference_desc">Nilai preferensi tertinggi</option><option value="preference_asc">Nilai preferensi terendah</option><option value="recent">Data terbaru ditambahkan</option></select></label></div>
        {rows.length === 0 ? <div className="empty-state"><strong>Mahasiswa tidak ditemukan</strong><p>Periksa kembali nama mahasiswa yang kamu masukkan.</p></div> : <div className="table-wrap"><table><thead><tr><th>Peringkat</th><th>Nama Mahasiswa</th><th>ID Mahasiswa</th>{result.mode === 'hybrid' && <><th>Prediksi Status</th><th>Probabilitas Risiko</th><th>Kategori Risiko</th></>}<th>Nilai Preferensi</th><th>Prioritas Bimbingan</th></tr></thead><tbody>{rows.map((row, i) => <tr key={row['ID Mahasiswa'] || i}><td><span className={`rank-number ${row['Peringkat TOPSIS'] <= 3 ? 'top-rank' : ''}`}>{row['Peringkat TOPSIS']}</span></td><td><strong>{row['Nama Mahasiswa'] || '—'}</strong></td><td><span className="table-id">{row['ID Mahasiswa'] || `Alternatif ${row['Peringkat TOPSIS']}`}</span></td>{result.mode === 'hybrid' && <><td>{row['Prediksi Status'] ?? '—'}</td><td>{row['Probabilitas Risiko'] != null ? `${(row['Probabilitas Risiko'] * 100).toFixed(2)}%` : '—'}</td><td><span className={`pill ${row['Kategori Risiko'] === 'Tinggi' ? 'pill-red' : row['Kategori Risiko'] === 'Sedang' ? 'pill-orange' : 'pill-green'}`}>{row['Kategori Risiko'] || '—'}</span></td></>}<td><strong className="preference-value">{fmt(row['Nilai Preferensi'], 6)}</strong></td><td><span className={`pill ${row['Prioritas Bimbingan'] === 'Tinggi' ? 'pill-red' : row['Prioritas Bimbingan'] === 'Sedang' ? 'pill-orange' : 'pill-green'}`}>Prioritas {row['Prioritas Bimbingan']}</span></td></tr>)}</tbody></table></div>}
        <div className="pagination"><span>Menampilkan {filteredRows.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filteredRows.length)} dari {filteredRows.length.toLocaleString('id-ID')} hasil</span><div className="pagination-controls"><button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Sebelumnya</button><button disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Berikutnya</button></div></div>
      </section>
      {result.mode === 'hybrid' && <div className="notice warning results-note"><Info size={13} /> Probabilitas risiko mengacu pada kelas Status {result.risk_class} yang dipilih pengguna. Pastikan arti kelas 0/1 sudah benar sesuai dokumentasi dataset.</div>}
    </div>
  )
}
