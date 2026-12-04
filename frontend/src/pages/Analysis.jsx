import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BrainCircuit, Calculator, Check, LoaderCircle, Play, Sparkles, UploadCloud } from 'lucide-react'
import { api, readStorage, writeStorage, STORAGE_KEYS } from '../services/api.js'
import './Analysis.css'
import { notify } from '../services/notifications.js'

export default function Analysis() {
  const navigate = useNavigate()
  const customRows = useMemo(() => readStorage(STORAGE_KEYS.customRows, []), [])
  const savedSettings = readStorage(STORAGE_KEYS.settings, {})
  const [mode, setMode] = useState('hybrid')
  const [source, setSource] = useState(customRows.length ? 'custom' : 'builtin')
  const [trainingScope, setTrainingScope] = useState('paper50')
  const [riskClass, setRiskClass] = useState('')
  const [analysisName, setAnalysisName] = useState('Analisis prioritas bimbingan')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const dataCount = source === 'custom' ? customRows.length : 100000
  const submit = async (event) => {
    event.preventDefault(); setError(''); setSuccess('')
    if (source === 'custom' && customRows.length === 0) { setError('Belum ada data pengguna. Tambahkan data melalui halaman Input Data terlebih dahulu.'); return }
    if (mode === 'hybrid' && riskClass === '') { setError('Pilih kelas Status Kelulusan yang akan diperlakukan sebagai kelas berisiko.'); return }
    setLoading(true)
    try {
      const settings = savedSettings
      const result = await api.analyze({
        mode, data_source: source, rows: source === 'custom' ? customRows : undefined,
        training_scope: trainingScope, risk_class: mode === 'hybrid' ? Number(riskClass) : undefined,
        weights: settings.weights, directions: settings.directions, analysis_name: analysisName,
      })
      writeStorage(STORAGE_KEYS.latestResult, result)
      setSuccess('Analisis selesai. Membuka halaman hasil…')
      notify('success', 'Analisis selesai', `${result.alternative_count.toLocaleString('id-ID')} alternatif selesai dianalisis dengan ${mode === 'hybrid' ? 'Naive Bayes + TOPSIS' : 'TOPSIS saja'}.`)
      navigate('/results')
    } catch (e) { setError(e.message); notify('error', 'Analisis gagal', e.message) } finally { setLoading(false) }
  }
  return (
    <div className="analysis-page">
      <div className="page-intro"><div><h2>Atur Proses Analisis</h2><p>Pilih salah satu dari dua alur metode yang tersedia pada sistem.</p></div><span className="pill pill-blue">2 pilihan metode</span></div>
      <form onSubmit={submit}>
        <section className="card method-section"><div className="card-header"><div><h3>1. Pilih Metode Analisis</h3><p>Metode yang dipilih menentukan alur pengolahan data.</p></div></div><div className="method-options">
          <label className={`method-option ${mode === 'hybrid' ? 'selected' : ''}`}><input type="radio" name="mode" value="hybrid" checked={mode === 'hybrid'} onChange={() => setMode('hybrid')}/><div className="method-option-head"><div className="method-icon blue"><BrainCircuit size={22}/></div><span className="option-check">{mode === 'hybrid' && <Check size={13}/>}</span></div><span className="method-eyebrow">OPSI 1 · METODE TERINTEGRASI</span><strong>Naive Bayes + TOPSIS</strong><p>Naive Bayes mengklasifikasikan risiko akademik. Mahasiswa dengan risiko sedang dan tinggi diteruskan ke TOPSIS untuk menentukan urutan prioritas bimbingan.</p><div className="method-steps"><span>Input data</span><i>›</i><span>Naive Bayes</span><i>›</i><span>TOPSIS</span></div></label>
          <label className={`method-option ${mode === 'topsis' ? 'selected' : ''}`}><input type="radio" name="mode" value="topsis" checked={mode === 'topsis'} onChange={() => setMode('topsis')}/><div className="method-option-head"><div className="method-icon cyan"><Calculator size={22}/></div><span className="option-check">{mode === 'topsis' && <Check size={13}/>}</span></div><span className="method-eyebrow">OPSI 2 · TANPA KLASIFIKASI</span><strong>TOPSIS Saja</strong><p>Data langsung diproses menggunakan TOPSIS. Semua alternatif yang dipilih pengguna ikut dalam perhitungan tanpa penyaringan risiko Naive Bayes.</p><div className="method-steps"><span>Input data</span><i>›</i><span>TOPSIS</span><i>›</i><span>Prioritas</span></div></label>
        </div></section>
        <section className="card analysis-config"><div className="card-header"><div><h3>2. Pilih Sumber Data</h3><p>Tentukan data yang akan dianalisis oleh sistem.</p></div></div><div className="source-options"><label className={`source-option ${source === 'builtin' ? 'selected' : ''}`}><input type="radio" name="source" checked={source === 'builtin'} onChange={() => setSource('builtin')}/><div><strong>Dataset Bawaan Penelitian</strong><span>100.000 baris dari dataset kelulusan mahasiswa yang disertakan pada proyek.</span></div><span className="source-count">100K</span></label><label className={`source-option ${source === 'custom' ? 'selected' : ''}`}><input type="radio" name="source" checked={source === 'custom'} onChange={() => setSource('custom')}/><div><strong>Data Input Pengguna</strong><span>Data yang dimasukkan manual atau diunggah melalui halaman Input Data.</span></div><span className="source-count">{customRows.length.toLocaleString('id-ID')} baris</span></label></div>
          {source === 'custom' && customRows.length === 0 && <div className="notice warning source-warning">Belum ada data input. <a href="/input">Buka halaman Input Data <UploadCloud size={12}/></a></div>}
          {source === 'custom' && customRows.length > 0 && <div className="notice success source-warning">Siap dianalisis: {customRows.length.toLocaleString('id-ID')} baris data pengguna.</div>}
          {mode === 'hybrid' && <div className="form-grid analysis-fields"><div className="form-field"><label htmlFor="risk-class">Kelas Status Kelulusan yang dianggap berisiko</label><select id="risk-class" required value={riskClass} onChange={e => setRiskClass(e.target.value)}><option value="">Pilih kelas risiko…</option><option value="0">Status 0 dianggap berisiko</option><option value="1">Status 1 dianggap berisiko</option></select><small>Pemetaan nilai 0/1 belum dijelaskan secara eksplisit pada artikel/dataset. Pastikan kelas ini berdasarkan definisi label asli sebelum menjalankan analisis.</small></div><div className="form-field"><label htmlFor="training-scope">Data pelatihan Naive Bayes</label><select id="training-scope" value={trainingScope} onChange={e => setTrainingScope(e.target.value)}><option value="paper50">50 data pertama (sesuai eksperimen artikel)</option><option value="full">Seluruh dataset bawaan (100.000 data)</option></select><small>Model dievaluasi dengan pembagian stratified 80:20 dan random_state 42.</small></div></div>}
          {mode === 'topsis' && <div className="notice source-warning">Mode TOPSIS saja tidak menggunakan label Status Kelulusan dan tidak memerlukan pilihan kelas risiko.</div>}
        </section>
        <section className="card run-section"><div className="card-header"><div><h3>3. Jalankan Analisis</h3><p>Periksa pilihan sebelum memulai perhitungan.</p></div><Sparkles size={18} color="#4c7ed0"/></div><div className="run-body"><div className="form-field analysis-name"><label htmlFor="analysis-name">Nama analisis (opsional)</label><input id="analysis-name" value={analysisName} onChange={e => setAnalysisName(e.target.value)} placeholder="Contoh: Analisis mahasiswa semester 6"/></div><div className="run-summary"><div><span>Metode</span><strong>{mode === 'hybrid' ? 'Naive Bayes + TOPSIS' : 'TOPSIS saja'}</strong></div><div><span>Sumber data</span><strong>{source === 'builtin' ? 'Dataset bawaan' : 'Data pengguna'}</strong></div><div><span>Jumlah data</span><strong>{dataCount.toLocaleString('id-ID')}</strong></div></div><button className="btn btn-primary run-button" type="submit" disabled={loading || (source === 'custom' && customRows.length === 0)}>{loading ? <><LoaderCircle className="spin" size={15}/> Sedang menghitung…</> : <><Play size={14} fill="currentColor"/> Jalankan Analisis</>}</button>{error && <div className="error-message">{error}</div>}{success && <div className="notice success">{success}</div>}</div></section>
      </form>
      <div className="notice warning analysis-footnote"><strong>Catatan akademik:</strong> bobot dan jenis benefit/cost TOPSIS menggunakan konfigurasi awal sesuai nilai bobot yang dicantumkan dalam artikel. Arah setiap kriteria masih dapat diubah melalui menu Pengaturan dan perlu divalidasi dengan dasar penelitian/pembimbing.</div>
    </div>
  )
}
