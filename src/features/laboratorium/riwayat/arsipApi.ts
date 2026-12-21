import { authFetch } from '../../../shared/api/http';

export interface ArsipItem {
  id: string;
  formCode: string;
  title: string;
  label: string;
  year: number;
  createdBy: string;
  createdAt: string;
  pdfSize: number;
  docxSize: number;
}

export interface ArsipMeta {
  formCode: string;
  title: string;
  label: string;
  year: number;
}

const toBase64 = (bytes: Uint8Array) => {
  let s = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(s);
};

const readError = async (res: Response, fallback: string) => {
  try {
    const json = await res.json();
    return new Error(json.message || fallback);
  } catch {
    return new Error(`${fallback} (HTTP ${res.status}).`);
  }
};

/** Tahun dari tanggal YYYY-MM-DD atau teks tahun; jatuh ke tahun berjalan bila tidak terbaca. */
export const tahunDari = (v: string) => {
  const y = Number(/\d{4}/.exec(v)?.[0]);
  return Number.isFinite(y) && y >= 2000 && y <= 2100 ? y : new Date().getFullYear();
};

export const arsipApi = {
  list: async (): Promise<ArsipItem[]> => {
    const res = await authFetch('/api/lab-archive');
    if (!res.ok) throw await readError(res, 'Gagal memuat riwayat dokumen');
    return (await res.json()).data ?? [];
  },

  save: async (meta: ArsipMeta, pdf: Blob, docx: Uint8Array): Promise<ArsipItem> => {
    const res = await authFetch('/api/lab-archive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...meta, pdfBase64: toBase64(new Uint8Array(await pdf.arrayBuffer())), docxBase64: toBase64(docx) }),
    });
    if (!res.ok) throw await readError(res, 'Gagal menyimpan ke riwayat');
    return (await res.json()).data;
  },

  remove: async (id: string): Promise<void> => {
    const res = await authFetch(`/api/lab-archive/${id}`, { method: 'DELETE' });
    if (!res.ok) throw await readError(res, 'Gagal menghapus arsip');
  },

  /** Tautan unduh langsung; autentikasi lewat cookie sesi. */
  fileUrl: (id: string, type: 'pdf' | 'docx') => `/api/lab-archive/${id}/file?type=${type}`,
};