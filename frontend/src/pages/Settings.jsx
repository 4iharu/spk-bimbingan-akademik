import { useEffect, useState } from 'react'
import { Save, RotateCcw, SlidersHorizontal, Info } from 'lucide-react'
import { api, readStorage, writeStorage, STORAGE_KEYS } from '../services/api.js'
import './Settings.css'
import { notify } from '../services/notifications.js'

export default function Settings() {
  const [defaults, setDefaults] = useState(null)
  const [settings, setSettings] = useState(() => readStorage(STORAGE_KEYS.settings, null))
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { api.config().then(config => {
    setDefaults(config)
    setSettings(current => ({ weights: Object.fromEntries(config.feature_columns.map(key => [key, current?.weights?.[key] ?? config.default_weights[key]])), directions: Object.fromEntries(config.feature_columns.map(key => [key, current?.directions?.[key] ?? config.default_directions[key]])) }))
  }).catch(e => setError(e.message)) }, [])
  const updateWeight = (key, value) => setSettings(s => ({ ...s, weights: { ...s.weights, [key]: value === '' ? '' : Number(value) } }))
  const updateDirection = (key, value) => setSettings(s => ({ ...s, directions: { ...s.directions, [key]: value } }))
  const save = () => {
    setError('')
    const vals = Object.values(settings.weights).map(Number)
    if (vals.some(v => !Number.isFinite(v) || v < 0) || vals.reduce((a,b)=>a+b,0) <= 0) { setError('Bobot harus berupa angka nol atau lebih dan jumlah bobot harus lebih dari nol.'); return }
    writeStorage(STORAGE_KEYS.settings, settings); setMessage('Pengaturan berhasil disimpan pada browser ini dan digunakan untuk analisis berikutnya.'); notify('success', 'Pengaturan disimpan', 'Bobot dan arah kriteria TOPSIS berhasil diperbarui.')
  }
  const reset = () => { if (!defaults) return; const resetSettings = { weights: defaults.default_weights, directions: defaults.default_directions }; setSettings(resetSettings); writeStorage(STORAGE_KEYS.settings, resetSettings); setMessage('Pengaturan dikembalikan ke nilai awal.'); setError(''); notify('info', 'Pengaturan direset', 'Bobot dan arah kriteria dikembalikan ke pengaturan awal SIBIMA.') }
  if (!settings || !defaults) return <div className="settings-page"><div className="loading">Memuat konfigurasi…</div>{error && <div className="error-message">{error}</div>}</div>
  const fields = defaults.feature_columns
  const totalWeight = fields.reduce((sum, key) => sum + Number(settings.weights[key] || 0), 0)
  return <div className="settings-page"><div className="page-intro"><div><h2>Pengaturan Metode</h2><p>Atur bobot dan jenis kriteria yang digunakan pada perhitungan TOPSIS.</p></div><button className="btn btn-secondary" onClick={reset}><RotateCcw size={13}/> Reset awal</button></div>
    <div className="notice warning settings-notice"><Info size={14}/> Nilai bobot awal mengikuti artikel penelitian. Arah benefit/cost merupakan konfigurasi awal aplikasi karena artikel belum merinci arah masing-masing kriteria. Mohon validasi sebelum digunakan sebagai hasil penelitian.</div>
    <section className="card settings-card"><div className="card-header"><div><h3><SlidersHorizontal size={15}/> Bobot dan Jenis Kriteria TOPSIS</h3><p>Bobot akan dinormalisasi otomatis ketika perhitungan dilakukan.</p></div><span className="pill pill-blue">8 kriteria</span></div><div className="table-wrap"><table><thead><tr><th>Kriteria</th><th>Bobot awal</th><th>Bobot digunakan</th><th>Jenis kriteria</th></tr></thead><tbody>{fields.map(key=><tr key={key}><td><strong className="criteria-label">{defaults.display_names[key]}</strong></td><td>{defaults.default_weights[key]}</td><td><input className="weight-input" type="number" min="0" step="0.1" value={settings.weights[key]} onChange={e=>updateWeight(key,e.target.value)}/></td><td><select className="direction-select" value={settings.directions[key]} onChange={e=>updateDirection(key,e.target.value)}><option value="benefit">Benefit (semakin besar semakin baik)</option><option value="cost">Cost (semakin kecil semakin baik)</option></select></td></tr>)}</tbody></table></div><div className="settings-total"><span>Total bobot sebelum normalisasi</span><strong>{totalWeight.toLocaleString('id-ID')}</strong></div><div className="settings-save-row"><span>Pengaturan tersimpan di browser yang sedang digunakan.</span><button className="btn btn-primary" onClick={save}><Save size={14}/> Simpan Pengaturan</button></div></section>
    {error && <div className="error-message settings-feedback">{error}</div>}{message && <div className="notice success settings-feedback">{message}</div>}
    <section className="card target-info"><div className="card-header"><div><h3>Informasi Atribut Target</h3><p>Label untuk klasifikasi Naive Bayes.</p></div></div><div className="card-body"><div className="target-labels"><div><span>Nama kolom</span><strong>Status Kelulusan</strong></div><div><span>Nilai label yang ditemukan</span><strong>0 dan 1</strong></div><div><span>Jumlah data</span><strong>{defaults.dataset_rows.toLocaleString('id-ID')}</strong></div></div><p className="field-hint">Aplikasi meminta pengguna memilih kelas 0 atau 1 yang dianggap berisiko sebelum menjalankan Naive Bayes. Pemilihan ini diperlukan sampai definisi label dari sumber dataset terkonfirmasi.</p></div></section>
  </div>
}
