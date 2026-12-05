// Local development menggunakan backend lokal.
// Production menggunakan endpoint /api pada domain Vercel yang sama.
const API_BASE = import.meta.env.DEV
  ? (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "")
  : "";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options);
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    throw new Error(
      body?.detail || body?.message || `Permintaan gagal (${response.status})`,
    );
  }

  return body;
}

export const api = {
  health: () => request("/api/health"),

  dashboard: () => request("/api/dashboard"),

  dataset: (page = 1, pageSize = 10, search = "", sort = "source") =>
    request(
      `/api/dataset?page=${page}&page_size=${pageSize}&search=${encodeURIComponent(search)}&sort=${encodeURIComponent(sort)}`,
    ),

  config: () => request("/api/config"),

  analyze: (payload) =>
    request("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  previewCsv: async (file) => {
    const form = new FormData();
    form.append("file", file);

    return request("/api/preview-csv", {
      method: "POST",
      body: form,
    });
  },

  datasetDownloadUrl: `${API_BASE}/api/dataset/download`,
};

export const STORAGE_KEYS = {
  customRows: "spk_custom_rows",
  latestResult: "spk_latest_result",
  settings: "spk_settings",
};

export function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    throw new Error(
      "Penyimpanan browser tidak mencukupi. Coba unggah file CSV yang lebih kecil atau hapus data input sebelumnya.",
    );
  }
}
