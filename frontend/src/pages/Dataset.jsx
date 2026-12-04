import { useEffect, useState } from 'react'
import { Download, ChevronLeft, ChevronRight, RefreshCw, Search, X, ArrowDownUp } from 'lucide-react'
import { api } from '../services/api.js'
import { notify } from '../services/notifications.js'
import './Dataset.css'

const columns = [
  ['ID Mahasiswa', 'ID'], ['Nama Mahasiswa', 'Nama Mahasiswa'], ['IPK', 'IPK'], ['Mata Kuliah 0 Lulus', 'MK Tidak Lulus'],
  ['Jumlah Cuti Akademik', 'Cuti'], ['Pekerjaan Sambil Kuliah', 'Bekerja'],
  ['Jumlah Semester', 'Semester'], ['Status Kelulusan', 'Status'],
  ['IPS Rata-rata', 'IPS Rata-rata'], ['IPS Semester Akhir', 'IPS Akhir'], ['Kategori Kehadiran', 'Kehadiran'],
]

export default function Dataset() {
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('source')
  const load = () => {
    setLoading(true); setError('')
    api.dataset(page, 10, search, sort).then(setData).catch(e => setError(e.message)).finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [page, search, sort])
  const submitSearch = (event) => { event.preventDefault(); setPage(1); setSearch(searchInput.trim()) }
  const clearSearch = () => { setSearchInput(''); setPage(1); setSearch('') }
  const format = (value) => typeof value === 'number' ? Number(value).toLocaleString('id-ID', { maximumFractionDigits: 3 }) : value
  const refresh = () => { load(); notify('info', 'Dataset diperbarui', 'Tampilan dataset bawaan dimuat ulang.') }
  return (
    <div className="dataset-page">
      <div className="page-intro"><div><h2>Dataset Bawaan Penelitian</h2><p>Dataset kelulusan mahasiswa yang disertakan sebagai data awal sistem SIBIMA.</p></div><a className="btn btn-primary" href={api.datasetDownloadUrl}><Download size={14} /> Unduh CSV</a></div>
      <div className="dataset-info-grid"><div className="dataset-info"><span>Total baris dataset</span><strong>{data?.total?.toLocaleString('id-ID') ?? '—'}</strong></div><div className="dataset-info"><span>Atribut pada sumber</span><strong>10</strong></div><div className="dataset-info"><span>Atribut prediktor aktif</span><strong>8</strong></div><div className="dataset-info"><span>Atribut target</span><strong>Status Kelulusan</strong></div></div>
      <div className="notice warning dataset-warning"><strong>Catatan nama:</strong> CSV bawaan penelitian tidak memiliki nama asli mahasiswa. Karena itu, nama ditampilkan sebagai “—” dan pencarian berdasarkan nama hanya berfungsi untuk data pengguna yang memiliki nama. Data bawaan tetap dapat dilihat, diurutkan, dan dianalisis.</div>
      <section className="card dataset-table-card">
        <div className="card-header"><div><h3>Data Mahasiswa</h3><p>Menampilkan 10 baris per halaman · IPS Tren tidak digunakan dalam SIBIMA</p></div><button className="btn btn-secondary" onClick={refresh}><RefreshCw size={13} /> Muat ulang</button></div>
        <form className="table-search-row dataset-controls" onSubmit={submitSearch}>
          <div className="search-input-wrap"><Search size={15} /><input type="search" placeholder="Cari nama mahasiswa saja…" value={searchInput} onChange={e => setSearchInput(e.target.value)} /><button type="button" className="search-clear" onClick={clearSearch} aria-label="Hapus pencarian"><X size={13} /></button></div>
          <button className="btn btn-primary" type="submit">Cari Nama</button>
          <label className="sort-control"><ArrowDownUp size={14}/><span>Urutkan</span><select value={sort} onChange={e => { setSort(e.target.value); setPage(1) }} className="sort-select"><option value="source">Urutan dataset asli</option><option value="ipk_desc">IPK tertinggi</option><option value="ipk_asc">IPK terendah</option><option value="semester_desc">Semester terbanyak</option><option value="semester_asc">Semester paling sedikit</option></select></label>
        </form>
        {error && <div className="error-message dataset-error">{error}</div>}
        {loading ? <div className="loading">Memuat data…</div> : data?.total === 0 && search ? <div className="empty-state"><strong>Nama tidak ditemukan</strong><p>Dataset bawaan memang tidak menyediakan nama asli mahasiswa. Coba pencarian pada halaman Input Data untuk data yang kamu tambahkan sendiri.</p></div> : <div className="table-wrap"><table><thead><tr>{columns.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead><tbody>{(data?.items || []).map((row, i) => <tr key={row['ID Mahasiswa'] || i}>{columns.map(([key]) => <td key={key}>{key === 'ID Mahasiswa' ? <span className="table-id">{row[key]}</span> : key === 'Nama Mahasiswa' ? (row[key] || '—') : key === 'Status Kelulusan' ? <span className="pill pill-gray">{row[key]}</span> : key === 'Pekerjaan Sambil Kuliah' ? (row[key] === 1 ? 'Ya (1)' : 'Tidak (0)') : key === 'Kategori Kehadiran' ? ({ 0: 'Rendah (0)', 1: 'Sedang (1)', 2: 'Tinggi (2)' }[row[key]] || row[key]) : format(row[key])}</td>)}</tr>)}</tbody></table></div>}
        <div className="pagination"><span>{search ? `${(data?.total ?? 0).toLocaleString('id-ID')} hasil nama · ` : ''}Halaman {data?.page ?? page} dari {data?.pages ?? '—'} · Total {(data?.total ?? 0).toLocaleString('id-ID')} baris</span><div className="pagination-controls"><button disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}><ChevronLeft size={13} /></button><button disabled={!data || page >= data.pages || loading} onClick={() => setPage(p => p + 1)}><ChevronRight size={13} /></button></div></div>
      </section>
    </div>
  )
}
