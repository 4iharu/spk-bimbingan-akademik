from __future__ import annotations

import io
import math
import os
from pathlib import Path
from typing import Any, Literal

import numpy as np
import pandas as pd
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support
from sklearn.model_selection import train_test_split

APP_DIR = Path(__file__).resolve().parent
DATA_PATH = APP_DIR.parent / "data" / "dataset_kelulusan_mahasiswa.csv"

# Nama kolom mengikuti file CSV yang diberikan. Kolom "Mata Kuliah 0 Lulus"
# merupakan nama yang benar-benar ada pada file dataset sumber.
# IPS Tren sengaja dikeluarkan dari seluruh proses model dan pemeringkatan.
# Dataset sumber boleh masih memiliki kolom tersebut; kolom itu diabaikan.
NUMERIC_COLUMNS = [
    "IPK", "Mata Kuliah 0 Lulus", "Jumlah Cuti Akademik", "Jumlah Semester",
    "IPS Rata-rata", "IPS Semester Akhir",
]
CATEGORICAL_COLUMNS = ["Pekerjaan Sambil Kuliah", "Kategori Kehadiran"]
FEATURE_COLUMNS = [
    "IPK", "Mata Kuliah 0 Lulus", "Jumlah Cuti Akademik", "Pekerjaan Sambil Kuliah",
    "Jumlah Semester", "IPS Rata-rata", "IPS Semester Akhir", "Kategori Kehadiran",
]
TARGET_COLUMN = "Status Kelulusan"
DISPLAY_NAMES = {
    "IPK": "IPK",
    "Mata Kuliah 0 Lulus": "Mata Kuliah Tidak Lulus",
    "Jumlah Cuti Akademik": "Jumlah Cuti Akademik",
    "Pekerjaan Sambil Kuliah": "Pekerjaan Sambil Kuliah",
    "Jumlah Semester": "Jumlah Semester",
    "IPS Rata-rata": "IPS Rata-rata",
    "IPS Semester Akhir": "IPS Semester Akhir",
    "Kategori Kehadiran": "Kategori Kehadiran",
}
DEFAULT_WEIGHTS = {
    "IPK": 5,
    "Mata Kuliah 0 Lulus": 5,
    "Jumlah Cuti Akademik": 3,
    "Pekerjaan Sambil Kuliah": 2,
    "Jumlah Semester": 4,
    "IPS Rata-rata": 4,
    "IPS Semester Akhir": 4,
    "Kategori Kehadiran": 4,
}
# Arah kriteria awal untuk membantu pengguna. Verifikasi kembali dengan dosen
# pembimbing/ahli karena naskah artikel menyebut benefit/cost tetapi belum
# merinci arah setiap kriteria secara eksplisit.
DEFAULT_DIRECTIONS = {
    "IPK": "benefit",
    "Mata Kuliah 0 Lulus": "cost",
    "Jumlah Cuti Akademik": "cost",
    "Pekerjaan Sambil Kuliah": "cost",
    "Jumlah Semester": "cost",
    "IPS Rata-rata": "benefit",
    "IPS Semester Akhir": "benefit",
    "Kategori Kehadiran": "benefit",
}

app = FastAPI(
    title="SIBIMA - Sistem Bimbingan Mahasiswa",
    version="1.1.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

cors_origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def load_dataset() -> pd.DataFrame:
    if not DATA_PATH.exists():
        raise RuntimeError(f"Dataset bawaan tidak ditemukan: {DATA_PATH}")
    df = pd.read_csv(DATA_PATH)
    # Alias agar file dengan nama kolom yang lebih deskriptif tetap diterima.
    aliases = {
        "Mata Kuliah Tidak Lulus": "Mata Kuliah 0 Lulus",
        "Mata Kuliah 0 Lulus": "Mata Kuliah 0 Lulus",
    }
    for old, new in aliases.items():
        if old in df.columns and new not in df.columns:
            df = df.rename(columns={old: new})
    required = FEATURE_COLUMNS + [TARGET_COLUMN]
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise RuntimeError(f"Kolom dataset bawaan tidak lengkap: {missing}")
    for col in required:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df = df.dropna(subset=required).reset_index(drop=True)
    # Kolom lama tetap ada di CSV sumber, tetapi tidak digunakan oleh SIBIMA.
    return df.drop(columns=["IPS Tren"], errors="ignore")


BUILTIN_DF = load_dataset()
LATEST_ANALYSIS: dict[str, Any] | None = None


class AnalysisRequest(BaseModel):
    mode: Literal["hybrid", "topsis"]
    data_source: Literal["builtin", "custom"] = "custom"
    rows: list[dict[str, Any]] | None = None
    training_scope: Literal["paper50", "full"] = "paper50"
    risk_class: int | None = None
    weights: dict[str, float] | None = None
    directions: dict[str, Literal["benefit", "cost"]] | None = None
    analysis_name: str | None = None


class MixedNaiveBayes:
    """Mixed Naive Bayes: Gaussian likelihood for numeric and categorical
    likelihood with Laplace smoothing for categorical attributes."""

    def __init__(self, alpha: float = 1.0, var_smoothing: float = 1e-9):
        self.alpha = alpha
        self.var_smoothing = var_smoothing
        self.classes_: np.ndarray | None = None
        self.priors_: dict[int, float] = {}
        self.means_: dict[int, np.ndarray] = {}
        self.vars_: dict[int, np.ndarray] = {}
        self.cat_probs_: dict[tuple[int, str], dict[int, float]] = {}
        self.cat_values_: dict[str, list[int]] = {}

    def fit(self, df: pd.DataFrame, y: pd.Series) -> "MixedNaiveBayes":
        x = df[FEATURE_COLUMNS].copy()
        y_arr = pd.to_numeric(y).astype(int).to_numpy()
        self.classes_ = np.unique(y_arr)
        for col in CATEGORICAL_COLUMNS:
            self.cat_values_[col] = sorted(pd.to_numeric(x[col]).dropna().astype(int).unique().tolist())
        for cls in self.classes_:
            mask = y_arr == cls
            x_cls = x.loc[mask]
            self.priors_[int(cls)] = float(mask.sum() / len(y_arr))
            values = x_cls[NUMERIC_COLUMNS].astype(float).to_numpy()
            self.means_[int(cls)] = values.mean(axis=0)
            self.vars_[int(cls)] = np.maximum(values.var(axis=0), self.var_smoothing)
            for col in CATEGORICAL_COLUMNS:
                col_values = x_cls[col].astype(int)
                universe = self.cat_values_[col]
                denom = len(col_values) + self.alpha * max(len(universe), 1)
                counts = col_values.value_counts().to_dict()
                self.cat_probs_[(int(cls), col)] = {
                    int(v): float((counts.get(v, 0) + self.alpha) / denom) for v in universe
                }
        return self

    def predict_proba(self, df: pd.DataFrame) -> np.ndarray:
        if self.classes_ is None:
            raise RuntimeError("Model belum dilatih")
        x = df[FEATURE_COLUMNS].copy()
        nums = x[NUMERIC_COLUMNS].astype(float).to_numpy()
        scores = []
        for cls in self.classes_:
            cls_int = int(cls)
            mean = self.means_[cls_int]
            var = self.vars_[cls_int]
            logp = np.full(len(x), math.log(max(self.priors_[cls_int], 1e-15)))
            logp += (-0.5 * np.log(2 * np.pi * var) - ((nums - mean) ** 2) / (2 * var)).sum(axis=1)
            for col in CATEGORICAL_COLUMNS:
                probs = self.cat_probs_[(cls_int, col)]
                vals = x[col].astype(int).to_numpy()
                likelihood = np.array([probs.get(int(v), self.alpha / (len(probs) + self.alpha * max(len(probs), 1))) for v in vals])
                logp += np.log(np.maximum(likelihood, 1e-15))
            scores.append(logp)
        score_matrix = np.vstack(scores).T
        score_matrix -= score_matrix.max(axis=1, keepdims=True)
        exp_scores = np.exp(score_matrix)
        return exp_scores / exp_scores.sum(axis=1, keepdims=True)

    def predict(self, df: pd.DataFrame) -> np.ndarray:
        probabilities = self.predict_proba(df)
        return self.classes_[np.argmax(probabilities, axis=1)]


def normalize_rows(rows: list[dict[str, Any]]) -> pd.DataFrame:
    if not rows:
        raise HTTPException(400, "Tidak ada data untuk dianalisis.")
    df = pd.DataFrame(rows)
    # Abaikan kolom IPS Tren dari file lama; sistem sekarang memakai 8 prediktor.
    df = df.drop(columns=["IPS Tren"], errors="ignore")
    if "Mata Kuliah Tidak Lulus" in df.columns and "Mata Kuliah 0 Lulus" not in df.columns:
        df = df.rename(columns={"Mata Kuliah Tidak Lulus": "Mata Kuliah 0 Lulus"})
    missing = [c for c in FEATURE_COLUMNS if c not in df.columns]
    if missing:
        labels = [DISPLAY_NAMES.get(c, c) for c in missing]
        raise HTTPException(400, "Kolom prediktor belum lengkap: " + ", ".join(labels))
    for col in FEATURE_COLUMNS:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    if df[FEATURE_COLUMNS].isna().any().any():
        bad_cols = df[FEATURE_COLUMNS].columns[df[FEATURE_COLUMNS].isna().any()].tolist()
        raise HTTPException(400, "Ada nilai kosong atau bukan angka pada: " + ", ".join(DISPLAY_NAMES.get(c, c) for c in bad_cols))
    # Nama adalah identitas tampilan/pencarian, bukan fitur model.
    if "Nama Mahasiswa" not in df.columns:
        df["Nama Mahasiswa"] = ""
    df["Nama Mahasiswa"] = df["Nama Mahasiswa"].fillna("").astype(str).str.strip()
    if df["Nama Mahasiswa"].eq("").any():
        raise HTTPException(400, "Nama Mahasiswa wajib diisi pada seluruh data pengguna.")
    # Beri ID sementara untuk alternatif jika pengguna tidak menyediakannya.
    if "ID Mahasiswa" not in df.columns:
        df.insert(0, "ID Mahasiswa", [f"MHS-{i+1:04d}" for i in range(len(df))])
    else:
        missing_ids = df["ID Mahasiswa"].isna() | (df["ID Mahasiswa"].astype(str).str.strip() == "")
        df.loc[missing_ids, "ID Mahasiswa"] = [f"MHS-{i+1:04d}" for i in range(int(missing_ids.sum()))]
    return df.reset_index(drop=True)


def evaluate_model(train_df: pd.DataFrame) -> tuple[MixedNaiveBayes, dict[str, Any]]:
    X = train_df[FEATURE_COLUMNS]
    y = train_df[TARGET_COLUMN].astype(int)
    if y.nunique() < 2 or y.value_counts().min() < 2:
        raise HTTPException(400, "Data pelatihan harus memiliki minimal dua kelas dan sedikitnya dua data pada setiap kelas.")
    try:
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )
    except ValueError as exc:
        raise HTTPException(400, f"Pembagian data 80:20 gagal: {exc}")
    eval_model = MixedNaiveBayes().fit(X_train, y_train)
    predicted = eval_model.predict(X_test)
    labels = sorted(y.unique().tolist())
    precision, recall, f1, _ = precision_recall_fscore_support(
        y_test, predicted, labels=labels, zero_division=0
    )
    cm = confusion_matrix(y_test, predicted, labels=labels).tolist()
    metrics = {
        "accuracy": float(accuracy_score(y_test, predicted)),
        "labels": [int(v) for v in labels],
        "confusion_matrix": cm,
        "per_class": [
            {"class": int(label), "precision": float(p), "recall": float(r), "f1": float(f)}
            for label, p, r, f in zip(labels, precision, recall, f1)
        ],
        "train_count": int(len(X_train)),
        "test_count": int(len(X_test)),
        "random_state": 42,
        "test_size": 0.2,
    }
    # Model inferensi dilatih ulang pada seluruh data referensi setelah evaluasi.
    final_model = MixedNaiveBayes().fit(X, y)
    return final_model, metrics


def run_topsis(
    df: pd.DataFrame,
    weights: dict[str, float] | None = None,
    directions: dict[str, str] | None = None,
) -> pd.DataFrame:
    weights = weights or DEFAULT_WEIGHTS
    directions = directions or DEFAULT_DIRECTIONS
    weight_values = np.array([float(weights.get(c, DEFAULT_WEIGHTS[c])) for c in FEATURE_COLUMNS], dtype=float)
    if np.any(weight_values < 0) or weight_values.sum() <= 0:
        raise HTTPException(400, "Bobot TOPSIS harus bernilai positif dan jumlahnya lebih dari nol.")
    normalized_weights = weight_values / weight_values.sum()
    matrix = df[FEATURE_COLUMNS].astype(float).to_numpy()
    norms = np.sqrt((matrix ** 2).sum(axis=0))
    norms[norms == 0] = 1
    normalized = matrix / norms
    weighted = normalized * normalized_weights
    direction_list = [directions.get(c, DEFAULT_DIRECTIONS[c]) for c in FEATURE_COLUMNS]
    ideal_positive, ideal_negative = [], []
    for idx, direction in enumerate(direction_list):
        column = weighted[:, idx]
        if direction == "benefit":
            ideal_positive.append(float(column.max()))
            ideal_negative.append(float(column.min()))
        else:
            ideal_positive.append(float(column.min()))
            ideal_negative.append(float(column.max()))
    d_positive = np.sqrt(((weighted - np.array(ideal_positive)) ** 2).sum(axis=1))
    d_negative = np.sqrt(((weighted - np.array(ideal_negative)) ** 2).sum(axis=1))
    denominator = d_positive + d_negative
    preference = np.divide(d_negative, denominator, out=np.zeros_like(d_negative), where=denominator != 0)
    result = df.copy()
    result["Nilai Preferensi"] = preference
    result = result.sort_values("Nilai Preferensi", ascending=False).reset_index(drop=True)
    result["Peringkat TOPSIS"] = np.arange(1, len(result) + 1)
    n = len(result)
    high_count = min(n, max(1, math.ceil(n * 0.20))) if n else 0
    medium_count = min(max(n - high_count, 0), max(1, math.ceil(n * 0.30))) if n > high_count else 0
    categories = ["Tinggi"] * high_count + ["Sedang"] * medium_count + ["Rendah"] * max(0, n - high_count - medium_count)
    result["Prioritas Bimbingan"] = categories
    return result


def records_for_response(df: pd.DataFrame, limit: int = 500) -> list[dict[str, Any]]:
    shown = df.head(limit).copy()
    shown = shown.replace({np.nan: None})
    return shown.to_dict(orient="records")


@app.get("/api/health")
def health():
    return {"status": "ok", "message": "Backend SIBIMA berjalan", "dataset_rows": int(len(BUILTIN_DF))}


@app.get("/api/dashboard")
def dashboard():
    label_counts = BUILTIN_DF[TARGET_COLUMN].value_counts().sort_index().to_dict()
    return {
        "dataset_rows": int(len(BUILTIN_DF)),
        "feature_count": len(FEATURE_COLUMNS),
        "target_count": len(label_counts),
        "label_distribution": [{"label": int(k), "count": int(v)} for k, v in label_counts.items()],
        "last_analysis": None if LATEST_ANALYSIS is None else {
            "mode": LATEST_ANALYSIS.get("mode"),
            "created_at": LATEST_ANALYSIS.get("created_at"),
            "alternative_count": LATEST_ANALYSIS.get("alternative_count"),
        },
    }


@app.get("/api/dataset")
def dataset_page(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    search: str | None = Query(None, max_length=100),
    sort: Literal["source", "ipk_desc", "ipk_asc", "semester_desc", "semester_asc"] = "source",
):
    # Dataset bawaan tidak memuat nama asli mahasiswa. Nama dibiarkan kosong,
    # sehingga pencarian nama hanya menghasilkan data bila sumber memang punya nama.
    data = BUILTIN_DF.copy()
    data.insert(0, "ID Mahasiswa", [f"DATA-{i+1:06d}" for i in range(len(data))])
    data.insert(1, "Nama Mahasiswa", "")
    query = (search or "").strip().casefold()
    if query:
        data = data.loc[data["Nama Mahasiswa"].fillna("").astype(str).str.casefold().str.contains(query, regex=False)].copy()
    if sort == "ipk_desc":
        data = data.sort_values("IPK", ascending=False, kind="stable")
    elif sort == "ipk_asc":
        data = data.sort_values("IPK", ascending=True, kind="stable")
    elif sort == "semester_desc":
        data = data.sort_values("Jumlah Semester", ascending=False, kind="stable")
    elif sort == "semester_asc":
        data = data.sort_values("Jumlah Semester", ascending=True, kind="stable")
    total = int(len(data))
    pages = max(1, int(math.ceil(total / page_size)))
    start = (page - 1) * page_size
    page_data = data.iloc[start:start + page_size].copy()
    return {
        "page": page,
        "page_size": page_size,
        "total": total,
        "pages": pages,
        "search": query,
        "sort": sort,
        "name_search_available": bool(BUILTIN_DF.get("Nama Mahasiswa", pd.Series(dtype=str)).fillna("").astype(str).str.strip().ne("").any()),
        "items": records_for_response(page_data, limit=page_size),
    }


@app.get("/api/dataset/download")
def download_dataset():
    clean_csv = BUILTIN_DF.to_csv(index=False)
    return Response(
        content="\ufeff" + clean_csv,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="dataset_sibima_8_prediktor.csv"'},
    )

@app.post("/api/preview-csv")
async def preview_csv(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(400, "File harus berformat CSV.")
    content = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(400, f"CSV tidak dapat dibaca: {exc}")
    df = df.drop(columns=["IPS Tren"], errors="ignore")
    if "Mata Kuliah Tidak Lulus" in df.columns and "Mata Kuliah 0 Lulus" not in df.columns:
        df = df.rename(columns={"Mata Kuliah Tidak Lulus": "Mata Kuliah 0 Lulus"})
    missing = [c for c in FEATURE_COLUMNS if c not in df.columns]
    if missing:
        raise HTTPException(400, "Kolom CSV belum lengkap: " + ", ".join(DISPLAY_NAMES.get(c, c) for c in missing))
    for col in FEATURE_COLUMNS:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    if df[FEATURE_COLUMNS].isna().any().any():
        raise HTTPException(400, "CSV memiliki nilai kosong atau bukan angka pada atribut prediktor.")
    if "ID Mahasiswa" not in df.columns:
        df.insert(0, "ID Mahasiswa", [f"CSV-{i+1:04d}" for i in range(len(df))])
    if "Nama Mahasiswa" not in df.columns:
        raise HTTPException(400, "CSV pengguna wajib memiliki kolom Nama Mahasiswa untuk pencarian.")
    df["Nama Mahasiswa"] = df["Nama Mahasiswa"].fillna("").astype(str).str.strip()
    if df["Nama Mahasiswa"].eq("").any():
        raise HTTPException(400, "Kolom Nama Mahasiswa tidak boleh kosong.")
    return {"filename": file.filename, "count": int(len(df)), "rows": records_for_response(df, limit=100000)}


@app.post("/api/analyze")
def analyze(request: AnalysisRequest):
    global LATEST_ANALYSIS
    model_metrics = None
    if request.data_source == "builtin":
        if request.mode == "hybrid":
            base = BUILTIN_DF.head(50).copy() if request.training_scope == "paper50" else BUILTIN_DF.copy()
            base.insert(0, "ID Mahasiswa", [f"DATA-{i+1:06d}" for i in range(len(base))])
            base.insert(1, "Nama Mahasiswa", "")
            if request.risk_class not in (0, 1):
                raise HTTPException(400, "Pilih kelas Status Kelulusan yang dianggap sebagai kelas berisiko.")
            model, model_metrics = evaluate_model(base)
            X = base[FEATURE_COLUMNS]
            y = base[TARGET_COLUMN].astype(int)
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=0.2, random_state=42, stratify=y
            )
            eval_model = MixedNaiveBayes().fit(X_train, y_train)
            target_rows = base.loc[X_test.index].copy()
            probs = eval_model.predict_proba(target_rows[FEATURE_COLUMNS])
            class_order = [int(c) for c in eval_model.classes_]
            risk_index = class_order.index(int(request.risk_class))
            predictions = eval_model.predict(target_rows[FEATURE_COLUMNS]).astype(int)
            target_rows["Prediksi Status"] = predictions
            target_rows["Probabilitas Risiko"] = probs[:, risk_index]
            target_rows["Kategori Risiko"] = pd.cut(
                target_rows["Probabilitas Risiko"], bins=[-np.inf, 0.40, 0.70, np.inf],
                labels=["Rendah", "Sedang", "Tinggi"], right=False,
            ).astype(str)
            candidates = target_rows[target_rows["Kategori Risiko"].isin(["Sedang", "Tinggi"])].copy()
            source_note = "Data uji 20% dari 50 data pertama" if request.training_scope == "paper50" else "Data uji 20% dari seluruh dataset bawaan"
        else:
            candidates = BUILTIN_DF.copy()
            candidates.insert(0, "ID Mahasiswa", [f"DATA-{i+1:06d}" for i in range(len(candidates))])
            candidates.insert(1, "Nama Mahasiswa", "")
            source_note = "Seluruh dataset bawaan"
    else:
        if not request.rows:
            raise HTTPException(400, "Belum ada data pengguna. Tambahkan data manual atau unggah CSV.")
        candidates = normalize_rows(request.rows)
        source_note = "Data yang dimasukkan atau diunggah pengguna"
        if request.mode == "hybrid":
            if request.risk_class not in (0, 1):
                raise HTTPException(400, "Pilih kelas Status Kelulusan yang dianggap sebagai kelas berisiko.")
            base = BUILTIN_DF.head(50).copy() if request.training_scope == "paper50" else BUILTIN_DF.copy()
            model, model_metrics = evaluate_model(base)
            class_order = [int(c) for c in model.classes_]
            if int(request.risk_class) not in class_order:
                raise HTTPException(400, "Kelas risiko tidak ditemukan pada data pelatihan.")
            probs = model.predict_proba(candidates[FEATURE_COLUMNS])
            risk_index = class_order.index(int(request.risk_class))
            predictions = model.predict(candidates[FEATURE_COLUMNS]).astype(int)
            candidates["Prediksi Status"] = predictions
            candidates["Probabilitas Risiko"] = probs[:, risk_index]
            candidates["Kategori Risiko"] = pd.cut(
                candidates["Probabilitas Risiko"], bins=[-np.inf, 0.40, 0.70, np.inf],
                labels=["Rendah", "Sedang", "Tinggi"], right=False,
            ).astype(str)
            candidates = candidates[candidates["Kategori Risiko"].isin(["Sedang", "Tinggi"])].copy()
    if len(candidates) == 0:
        raise HTTPException(400, "Tidak ada alternatif yang memenuhi syarat untuk diproses TOPSIS.")
    ranked = run_topsis(candidates, request.weights, request.directions)
    now = pd.Timestamp.now(tz="Asia/Jakarta").isoformat()
    risk_summary = {}
    if "Kategori Risiko" in ranked.columns:
        risk_summary = {str(k): int(v) for k, v in ranked["Kategori Risiko"].value_counts().items()}
    priority_summary = {str(k): int(v) for k, v in ranked["Prioritas Bimbingan"].value_counts().items()}
    result = {
        "id": f"ANL-{pd.Timestamp.now().strftime('%Y%m%d%H%M%S')}",
        "created_at": now,
        "mode": request.mode,
        "analysis_name": request.analysis_name or "Analisis prioritas bimbingan",
        "data_source": request.data_source,
        "source_note": source_note,
        "training_scope": request.training_scope if request.mode == "hybrid" else None,
        "risk_class": request.risk_class if request.mode == "hybrid" else None,
        "alternative_count": int(len(ranked)),
        "input_count": int(len(candidates)),
        "risk_summary": risk_summary,
        "priority_summary": priority_summary,
        "model_metrics": model_metrics,
        "criteria": [
            {"key": c, "name": DISPLAY_NAMES[c], "weight": float((request.weights or DEFAULT_WEIGHTS).get(c, DEFAULT_WEIGHTS[c])), "direction": (request.directions or DEFAULT_DIRECTIONS).get(c, DEFAULT_DIRECTIONS[c])}
            for c in FEATURE_COLUMNS
        ],
        "results": records_for_response(ranked, limit=1000),
        "truncated": len(ranked) > 1000,
    }
    LATEST_ANALYSIS = result
    return result


@app.get("/api/analysis/latest")
def latest_analysis():
    if LATEST_ANALYSIS is None:
        return {"analysis": None}
    return {"analysis": LATEST_ANALYSIS}


@app.get("/api/config")
def config():
    return {
        "feature_columns": FEATURE_COLUMNS,
        "display_names": DISPLAY_NAMES,
        "numeric_columns": NUMERIC_COLUMNS,
        "categorical_columns": CATEGORICAL_COLUMNS,
        "default_weights": DEFAULT_WEIGHTS,
        "default_directions": DEFAULT_DIRECTIONS,
        "target_column": TARGET_COLUMN,
        "dataset_rows": int(len(BUILTIN_DF)),
    }
