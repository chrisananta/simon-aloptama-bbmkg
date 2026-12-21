import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, FileDown, FileText, Loader2, Trash2 } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { arsipApi, type ArsipItem } from './arsipApi';

const inputCls =
  'rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0052CC] focus:outline-none focus:ring-1 focus:ring-[#0052CC]';
const chip = (on: boolean) =>
  `px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${on ? 'bg-[#0052CC] text-white border-[#0052CC]' : 'bg-white text-slate-600 border-slate-300 hover:border-[#0052CC]'}`;

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const tanggalJam = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jayapura' });

export const RiwayatTab: React.FC = () => {
  const { user } = useAuth();
  const canDelete = user?.role === 'ADMIN_INSKAL' || user?.role === 'SUPER_ADMIN';
  const [items, setItems] = useState<ArsipItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [formCode, setFormCode] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await arsipApi.list());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat riwayat dokumen.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Tahun berjalan selalu ada, ditambah semua tahun yang sudah punya arsip (terbaru di depan). */
  const years = useMemo(() => {
    const set = new Set<number>([new Date().getFullYear(), ...items.map((i) => i.year)]);
    return [...set].sort((a, b) => b - a);
  }, [items]);

  const forms = useMemo(() => {
    const map = new Map<string, string>();
    items.filter((i) => i.year === year).forEach((i) => map.set(i.formCode, i.title));
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [items, year]);

  const rows = items.filter((i) => i.year === year && (!formCode || i.formCode === formCode));

  const hapus = async (item: ArsipItem) => {
    if (!window.confirm(`Hapus arsip "${item.formCode} · ${item.label || item.title}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    setDeleting(item.id);
    setError(null);
    try {
      await arsipApi.remove(item.id);
      setItems((p) => p.filter((x) => x.id !== item.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menghapus arsip.');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 space-y-5">
      <div>
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Archive size={18} className="text-[#0052CC]" /> Riwayat Dokumen
        </h3>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Pilih tahun">
        {years.map((y) => (
          <button key={y} type="button" aria-pressed={year === y} onClick={() => { setYear(y); setFormCode(''); }} className={chip(year === y)}>
            {y}
          </button>
        ))}
        <select aria-label="Filter formulir" className={`${inputCls} ml-auto`} value={formCode} onChange={(e) => setFormCode(e.target.value)}>
          <option value="">Semua formulir</option>
          {forms.map(([code, title]) => <option key={code} value={code}>{code} · {title}</option>)}
        </select>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">{error}</div>}

      {loading ? (
        <p className="text-xs text-slate-500 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Memuat riwayat...</p>
      ) : rows.length === 0 ? (
        <p className="text-xs text-slate-500 py-6 text-center">Belum ada dokumen tersimpan untuk tahun {year}.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-slate-700">
            <thead>
              <tr className="border-b border-slate-200 text-center">
                <th className="py-2 px-2 font-bold text-left">Formulir</th>
                <th className="px-2 font-bold">Keterangan</th>
                <th className="px-2 font-bold whitespace-nowrap">Disimpan</th>
                <th className="px-2 font-bold">Oleh</th>
                <th className="px-2 font-bold">Unduh</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 align-middle">
                  <td className="py-2 px-2 text-left">
                    <div className="font-bold text-slate-900">{r.formCode}</div>
                    <div className="text-slate-500">{r.title}</div>
                  </td>
                  <td className="px-2 text-center">{r.label || '-'}</td>
                  <td className="px-2 text-center whitespace-nowrap">{tanggalJam(r.createdAt)}</td>
                  <td className="px-2 text-center">{r.createdBy}</td>
                  <td className="px-2 text-center whitespace-nowrap">
                    <a href={arsipApi.fileUrl(r.id, 'pdf')} download className={`${chip(false)} inline-flex items-center gap-1.5 mr-2`} aria-label={`Unduh PDF ${r.formCode} ${r.label}`}>
                      <FileDown size={14} /> PDF <span className="font-normal text-slate-400">{kb(r.pdfSize)}</span>
                    </a>
                    <a href={arsipApi.fileUrl(r.id, 'docx')} download className={`${chip(false)} inline-flex items-center gap-1.5`} aria-label={`Unduh Word ${r.formCode} ${r.label}`}>
                      <FileText size={14} /> Word <span className="font-normal text-slate-400">{kb(r.docxSize)}</span>
                    </a>
                    {canDelete && (
                      <button type="button" onClick={() => void hapus(r)} disabled={deleting === r.id} aria-label={`Hapus arsip ${r.formCode} ${r.label}`} className="ml-2 p-2 rounded-xl border border-slate-300 text-slate-500 hover:text-rose-600 hover:border-rose-300 cursor-pointer disabled:opacity-50">
                        {deleting === r.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};