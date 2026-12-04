import { useMemo } from 'react'
import { Download, FileSpreadsheet, FileText, Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import { readStorage, STORAGE_KEYS } from '../services/api.js'
import EmptyState from '../components/EmptyState.jsx'
import './Reports.css'

export default function Reports() {
  const result = useMemo(() => readStorage(STORAGE_KEYS.latestResult, null), [])
  const exportFile = (format) => {
    if (!result) return
    const headers = Object.keys(result.results?.[0] || {})
    let content, type, ext
    if (format === 'json') {
      content = JSON.stringify({ ...result, results: result.results }, null, 2); type = 'application/json'; ext = 'json'
    } else {
      content = [headers.join(','), ...(result.results || []).map(row => headers.map(h => `"${String(row[h] ?? '').replaceAll('"','""')}"`).join(','))].join('\n')
      type = 'text/csv;charset=utf-8;'; ext = 'csv'
    }
    const blob = new Blob([format === 'csv' ? '\ufeff' : '', content], { type })
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `laporan-sibima-${result.id}.${ext}`; a.click(); URL.revokeObjectURL(url)
  }
  return <div className="reports-page"><div className="page-intro"><div><h2>Laporan Hasil Analisis</h2><p>Ekspor hasil analisis untuk dokumentasi dan pengolahan lanjutan.</p></div></div>
    {!result ? <section className="card"><EmptyState title="Belum ada laporan" message="Laporan tersedia setelah kamu menjalankan analisis."/><div className="empty-action"><Link to="/analysis" className="btn btn-primary">Mulai Analisis</Link></div></section> : <>
      <section className="card report-summary-card"><div className="report-summary-top"><div className="report-icon"><FileText size={23}/></div><div><span>LAPORAN TERAKHIR</span><strong>{result.mode === 'hybrid' ? 'Naive Bayes + TOPSIS' : 'TOPSIS saja'}</strong><small>{result.id} · {new Date(result.created_at).toLocaleString('id-ID')}</small></div></div><div className="report-summary-grid"><div><span>Sumber data</span><strong>{result.source_note}</strong></div><div><span>Jumlah alternatif</span><strong>{result.alternative_count.toLocaleString('id-ID')}</strong></div><div><span>Prioritas tinggi</span><strong>{(result.priority_summary?.Tinggi || 0).toLocaleString('id-ID')}</strong></div></div></section>
      <div className="report-download-grid"><div className="card report-download-card"><div className="download-file-icon csv"><FileSpreadsheet size={22}/></div><h3>Unduh Hasil CSV</h3><p>Unduh tabel hasil peringkat mahasiswa agar dapat dibuka dan diolah menggunakan Excel atau aplikasi spreadsheet lainnya.</p><button className="btn btn-primary" onClick={()=>exportFile('csv')}><Download size={14}/> Unduh CSV</button></div><div className="card report-download-card"><div className="download-file-icon json"><FileText size={22}/></div><h3>Unduh Laporan JSON</h3><p>Unduh hasil analisis lengkap beserta konfigurasi metode, metrik evaluasi model, ringkasan kategori, dan hasil peringkat.</p><button className="btn btn-secondary" onClick={()=>exportFile('json')}><Download size={14}/> Unduh JSON</button></div></div>
      <div className="notice warning report-note"><Info size={14}/> {result.truncated ? 'Hasil analisis memiliki lebih dari 1.000 alternatif. Berkas ekspor memuat 1.000 baris teratas yang disimpan oleh aplikasi.' : 'Berkas ekspor memuat seluruh hasil analisis yang tersimpan pada sesi browser ini.'} Hasil tersimpan secara lokal pada browser, belum disimpan sebagai arsip permanen di server.</div>
    </>}
  </div>
}
