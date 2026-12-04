import { useMemo, useState } from 'react'
import { FileUp, Plus, Trash2, Users, Download, UploadCloud, Search, X, ArrowDownUp } from 'lucide-react'
import Papa from 'papaparse'
import { Link } from 'react-router-dom'
import { readStorage, writeStorage, STORAGE_KEYS } from '../services/api.js'
import { notify } from '../services/notifications.js'
import './InputData.css'

// IPS Tren tidak digunakan lagi. Formulir memakai 8 atribut prediktor.
const fields = [
  { key: 'IPK', label: 'IPK', type: 'number', min: 0, max: 4, step: '0.01', placeholder: 'Contoh: 3.25' },
  { key: 'Mata Kuliah 0 Lulus', label: 'Mata Kuliah Tidak Lulus', type: 'number', min: 0, step: '1', placeholder: 'Contoh: 2' },
  { key: 'Jumlah Cuti Akademik', label: 'Jumlah Cuti Akademik', type: 'number', min: 0, step: '1', placeholder: 'Contoh: 1' },
  { key: 'Pekerjaan Sambil Kuliah', label: 'Pekerjaan Sambil Kuliah', type: 'select', options: [{ value: '0', label: 'Tidak (0)' }, { value: '1', label: 'Ya (1)' }] },
  { key: 'Jumlah Semester', label: 'Jumlah Semester', type: 'number', min: 1, step: '1', placeholder: 'Contoh: 8' },
  { key: 'IPS Rata-rata', label: 'IPS Rata-rata', type: 'number', min: 0, max: 4, step: '0.01', placeholder: 'Contoh: 3.20' },
  { key: 'IPS Semester Akhir', label: 'IPS Semester Akhir', type: 'number', min: 0, max: 4, step: '0.01', placeholder: 'Contoh: 3.45' },
  { key: 'Kategori Kehadiran', label: 'Kategori Kehadiran', type: 'select', options: [{ value: '0', label: 'Rendah (0)' }, { value: '1', label: 'Sedang (1)' }, { value: '2', label: 'Tinggi (2)' }] },
]
const empty = Object.fromEntries([
  ['Nama Mahasiswa', ''],
  ...fields.map(f => [f.key, f.type === 'select' ? f.options[0].value : '']),
])

function normalizeRow(source, index, sourceType = 'INPUT') {
  const row = { ...source }
  // Mengabaikan kolom IPS Tren dari CSV lama agar tidak masuk ke model baru.
  delete row['IPS Tren']
  if (row['Mata Kuliah Tidak Lulus'] !== undefined && row['Mata Kuliah 0 Lulus'] === undefined) row['Mata Kuliah 0 Lulus'] = row['Mata Kuliah Tidak Lulus']
  if (row.Nama !== undefined && row['Nama Mahasiswa'] === undefined) row['Nama Mahasiswa'] = row.Nama
  if (row.Name !== undefined && row['Nama Mahasiswa'] === undefined) row['Nama Mahasiswa'] = row.Name
  if (typeof row['Pekerjaan Sambil Kuliah'] === 'string') {
    const val = row['Pekerjaan Sambil Kuliah'].trim().toLowerCase()
    row['Pekerjaan Sambil Kuliah'] = ['ya', 'yes', '1'].includes(val) ? 1 : 0
  }
  if (typeof row['Kategori Kehadiran'] === 'string') {
    const val = row['Kategori Kehadiran'].trim().toLowerCase()
    row['Kategori Kehadiran'] = ({ rendah: 0, sedang: 1, tinggi: 2 })[val] ?? Number(val)
  }
  const name = String(row['Nama Mahasiswa'] ?? '').trim()
  if (!name) throw new Error(`Nama Mahasiswa wajib diisi pada baris ${index + 1}.`)
  const result = { 'Nama Mahasiswa': name }
  for (const key of fields.map(f => f.key)) {
    const n = Number(row[key])
    if (row[key] === undefined || row[key] === '' || !Number.isFinite(n)) throw new Error(`Kolom ${key} tidak valid pada baris ${index + 1}.`)
    result[key] = n
  }
  const providedId = String(row['ID Mahasiswa'] ?? '').trim()
  result['ID Mahasiswa'] = providedId || `${sourceType}-${String(index + 1).padStart(4, '0')}-${Date.now().toString().slice(-5)}`
  result.added_at = row.added_at || new Date(Date.now() + index).toISOString()
  if (row['Status Kelulusan'] !== undefined && row['Status Kelulusan'] !== '') result['Status Kelulusan'] = Number(row['Status Kelulusan'])
  return result
}

function sortEntries(entries, sortBy) {
  const copy = [...entries]
  const byName = (a, b) => (a.row['Nama Mahasiswa'] || '').localeCompare(b.row['Nama Mahasiswa'] || '', 'id', { sensitivity: 'base' })
  const byAdded = (a, b) => new Date(a.row.added_at || 0).getTime() - new Date(b.row.added_at || 0).getTime() || a.index - b.index
  switch (sortBy) {
    case 'name_asc': return copy.sort(byName)
    case 'name_desc': return copy.sort((a, b) => byName(b, a))
    case 'oldest': return copy.sort(byAdded)
    case 'ipk_desc': return copy.sort((a, b) => Number(b.row.IPK) - Number(a.row.IPK))
    case 'ipk_asc': return copy.sort((a, b) => Number(a.row.IPK) - Number(b.row.IPK))
    case 'semester_desc': return copy.sort((a, b) => Number(b.row['Jumlah Semester']) - Number(a.row['Jumlah Semester']))
    case 'semester_asc': return copy.sort((a, b) => Number(a.row['Jumlah Semester']) - Number(b.row['Jumlah Semester']))
    case 'newest':
    default: return copy.sort((a, b) => byAdded(b, a))
  }
}

export default function InputData() {
  const [form, setForm] = useState(empty)
  const [rows, setRows] = useState(() => readStorage(STORAGE_KEYS.customRows, []).map(row => {
    const clean = { ...row }; delete clean['IPS Tren']; return clean
  }))
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [filename, setFilename] = useState('')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const update = (key, value) => setForm(prev => ({ ...prev, [key]: value }))

  const addRow = (event) => {
    event.preventDefault(); setError(''); setMessage('')
    try {
      const row = normalizeRow(form, rows.length, 'INPUT')
      const updated = [...rows, row]
      writeStorage(STORAGE_KEYS.customRows, updated); setRows(updated); setForm(empty)
      const text = `Data ${row['Nama Mahasiswa']} berhasil ditambahkan.`
      setMessage(text)
      notify('success', 'Data mahasiswa ditambahkan', text)
    } catch (e) { setError(e.message); notify('error', 'Data belum tersimpan', e.message) }
  }

  const handleFile = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setBusy(true); setError(''); setMessage('')
    Papa.parse(file, {
      header: true, skipEmptyLines: true, dynamicTyping: true,
      complete: (result) => {
        try {
          if (result.errors.length) throw new Error(result.errors[0].message)
          const parsed = result.data.map((r, i) => normalizeRow(r, i, 'CSV'))
          if (!parsed.length) throw new Error('File tidak berisi data mahasiswa.')
          writeStorage(STORAGE_KEYS.customRows, parsed); setRows(parsed); setFilename(file.name); setSearch(''); setSortBy('newest')
          const text = `${parsed.length.toLocaleString('id-ID')} data mahasiswa berhasil diimpor dari ${file.name}.`
          setMessage(text)
          notify('success', 'Unggah CSV berhasil', text)
        } catch (e) { setError(e.message); notify('error', 'Unggah CSV gagal', e.message) } finally { setBusy(false); event.target.value = '' }
      },
      error: (e) => { setError(e.message); setBusy(false); notify('error', 'Unggah CSV gagal', e.message) },
    })
  }

  const removeRow = (index) => {
    const removed = rows[index]
    const updated = rows.filter((_, i) => i !== index)
    writeStorage(STORAGE_KEYS.customRows, updated); setRows(updated)
    notify('info', 'Data mahasiswa dihapus', `Data ${removed?.['Nama Mahasiswa'] || ''} telah dihapus dari daftar input.`)
  }
  const clearRows = () => {
    if (!window.confirm('Hapus semua data input mahasiswa dari browser ini?')) return
    writeStorage(STORAGE_KEYS.customRows, []); setRows([]); setFilename(''); setSearch(''); setMessage('Daftar input dikosongkan.')
    notify('warning', 'Daftar input dikosongkan', 'Semua data input pengguna telah dihapus dari browser ini.')
  }
  const filteredRows = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('id-ID')
    const entries = rows.map((row, index) => ({ row, index })).filter(({ row }) => !q || (row['Nama Mahasiswa'] || '').toLocaleLowerCase('id-ID').includes(q))
    return sortEntries(entries, sortBy)
  }, [rows, search, sortBy])
  const preview = filteredRows.slice(0, 10)

  return (
    <div className="input-page">
      <div className="page-intro">
        <div><h2>Masukkan Data Mahasiswa</h2><p>Tambahkan nama dan delapan atribut akademik, atau unggah file CSV.</p></div>
        <Link to="/analysis" className="btn btn-primary">Lanjut ke Analisis <Users size={14} /></Link>
      </div>
      <div className="notice input-note"><strong>Petunjuk:</strong> Nama Mahasiswa digunakan sebagai identitas dan pencarian, bukan sebagai variabel perhitungan. Isi delapan atribut prediktor; Status Kelulusan tidak diperlukan untuk prediksi. IPS Tren tidak digunakan.</div>
      <div className="input-grid">
        <section className="card manual-card">
          <div className="card-header"><div><h3>Input Manual</h3><p>Tambahkan satu mahasiswa setiap kali mengisi formulir</p></div><span className="pill pill-blue">Nama + 8 atribut</span></div>
          <form className="card-body" onSubmit={addRow}>
            <div className="form-grid">
              <div className="form-field form-field-full"><label htmlFor="nama-mahasiswa">Nama Mahasiswa</label><input id="nama-mahasiswa" type="text" maxLength={120} placeholder="Contoh: Andi Pratama" value={form['Nama Mahasiswa']} onChange={e => update('Nama Mahasiswa', e.target.value)} required /></div>
              {fields.map(field => <div className="form-field" key={field.key}><label htmlFor={field.key}>{field.label}</label>{field.type === 'select' ? <select id={field.key} value={form[field.key]} onChange={e => update(field.key, e.target.value)}>{field.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : <input id={field.key} type="number" min={field.min} max={field.max} step={field.step} placeholder={field.placeholder} value={form[field.key]} onChange={e => update(field.key, e.target.value)} required />}</div>)}
            </div>
            <div className="manual-actions"><span className="field-hint">Nama hanya untuk identitas. Nilai IPK dan IPS harus berada pada rentang 0–4.</span><button type="submit" className="btn btn-primary"><Plus size={14} /> Tambahkan Data</button></div>
          </form>
        </section>
        <section className="card upload-card">
          <div className="card-header"><div><h3>Unggah Dataset CSV</h3><p>Gunakan file CSV dengan kolom prediktor yang sesuai</p></div></div>
          <div className="card-body">
            <label className="drop-zone"><input type="file" accept=".csv,text/csv" onChange={handleFile} hidden /><div className="upload-symbol"><UploadCloud size={23} /></div><strong>{busy ? 'Membaca file…' : 'Pilih file CSV untuk diunggah'}</strong><span>Format .csv · Nama dan semua 8 atribut prediktor wajib tersedia</span><em><FileUp size={13} /> Pilih file</em></label>
            {filename && <div className="uploaded-file"><FileUp size={15} /><span>{filename}</span></div>}
            <div className="csv-columns"><strong>Nama kolom yang diterima</strong><p>Nama Mahasiswa, ID Mahasiswa (opsional), IPK, Mata Kuliah 0 Lulus (atau Mata Kuliah Tidak Lulus), Jumlah Cuti Akademik, Pekerjaan Sambil Kuliah, Jumlah Semester, IPS Rata-rata, IPS Semester Akhir, dan Kategori Kehadiran. IPS Tren pada CSV lama akan diabaikan. Status Kelulusan boleh disertakan untuk evaluasi.</p><a href="/contoh-input.csv" download><Download size={12} /> Unduh contoh format CSV</a></div>
          </div>
        </section>
      </div>
      {error && <div className="error-message input-feedback">{error}</div>}
      {message && <div className="notice success input-feedback">{message}</div>}
      <section className="card input-list-card">
        <div className="card-header"><div><h3>Daftar Data untuk Analisis</h3><p>{rows.length.toLocaleString('id-ID')} baris tersimpan pada browser ini {filename ? `· sumber ${filename}` : ''}</p></div><div className="toolbar">{rows.length > 0 && <button className="btn btn-danger" onClick={clearRows}><Trash2 size={13} /> Kosongkan</button>}</div></div>
        {rows.length === 0 ? <div className="empty-state"><div><Users size={23} /></div><strong>Belum ada data input</strong><p>Tambahkan data secara manual atau unggah CSV untuk mulai analisis.</p></div> : <>
          <div className="table-search-row input-sort-row">
            <div className="search-input-wrap"><Search size={15} /><input type="search" placeholder="Cari nama mahasiswa saja…" value={search} onChange={e => setSearch(e.target.value)} /><button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Hapus pencarian"><X size={13} /></button></div>
            <label className="sort-control"><ArrowDownUp size={14}/><span>Urutkan</span><select value={sortBy} onChange={e => setSortBy(e.target.value)} className="sort-select"><option value="newest">Terbaru ditambahkan</option><option value="oldest">Terlama ditambahkan</option><option value="name_asc">Nama A–Z</option><option value="name_desc">Nama Z–A</option><option value="ipk_desc">IPK tertinggi</option><option value="ipk_asc">IPK terendah</option><option value="semester_desc">Semester terbanyak</option><option value="semester_asc">Semester paling sedikit</option></select></label>
            <span className="field-hint">{filteredRows.length.toLocaleString('id-ID')} data ditemukan</span>
          </div>
          {preview.length === 0 ? <div className="empty-state"><strong>Data tidak ditemukan</strong><p>Masukkan nama mahasiswa yang sesuai.</p></div> : <><div className="table-wrap"><table><thead><tr><th>Nama Mahasiswa</th><th>ID</th><th>IPK</th><th>MK Tidak Lulus</th><th>Cuti</th><th>Bekerja</th><th>Semester</th><th>IPS Rata-rata</th><th>IPS Akhir</th><th>Kehadiran</th><th>Ditambahkan</th><th>Aksi</th></tr></thead><tbody>{preview.map(({ row, index }) => <tr key={`${row['ID Mahasiswa']}-${index}`}><td><strong>{row['Nama Mahasiswa'] || '—'}</strong></td><td><span className="table-id">{row['ID Mahasiswa']}</span></td><td>{row.IPK}</td><td>{row['Mata Kuliah 0 Lulus']}</td><td>{row['Jumlah Cuti Akademik']}</td><td>{row['Pekerjaan Sambil Kuliah'] === 1 ? 'Ya' : 'Tidak'}</td><td>{row['Jumlah Semester']}</td><td>{row['IPS Rata-rata']}</td><td>{row['IPS Semester Akhir']}</td><td>{({ 0: 'Rendah', 1: 'Sedang', 2: 'Tinggi' })[row['Kategori Kehadiran']] || row['Kategori Kehadiran']}</td><td>{row.added_at ? new Date(row.added_at).toLocaleDateString('id-ID') : '—'}</td><td><button className="row-delete" onClick={() => removeRow(index)} title="Hapus baris"><Trash2 size={13} /></button></td></tr>)}</tbody></table></div>{filteredRows.length > 10 && <div className="list-more">Menampilkan 10 dari {filteredRows.length.toLocaleString('id-ID')} data yang ditemukan.</div>}</>}
        </>}
      </section>
    </div>
  )
}
