import { FileSearch } from 'lucide-react'
export default function EmptyState({ title = 'Belum ada data', message = 'Data akan ditampilkan setelah tersedia.' }) {
  return <div className="empty-state"><div><FileSearch size={24} /></div><strong>{title}</strong><p>{message}</p></div>
}
