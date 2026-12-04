const STORAGE_KEY = 'sibima_notifications'

export function getNotifications() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  } catch {
    return []
  }
}

export function notify(type, title, message) {
  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    title,
    message,
    created_at: new Date().toISOString(),
    read: false,
  }
  const next = [item, ...getNotifications()].slice(0, 30)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Notifikasi toast tetap dikirim walaupun penyimpanan browser penuh.
  }
  window.dispatchEvent(new CustomEvent('sibima:notification', { detail: item }))
  return item
}

export function markAllNotificationsRead() {
  const next = getNotifications().map(item => ({ ...item, read: true }))
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Tidak perlu menghentikan interaksi bila localStorage tidak tersedia.
  }
  window.dispatchEvent(new CustomEvent('sibima:notifications-updated'))
  return next
}

export function clearNotifications() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Abaikan kegagalan penyimpanan browser.
  }
  window.dispatchEvent(new CustomEvent('sibima:notifications-updated'))
  return []
}
