import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FileDown, FileText, Loader2 } from 'lucide-react';
import type { LaboratoriumForm } from '../laboratoriumForms';
import { apiClient } from '../../../shared/api';
import { petugasService, type PetugasItem } from '../../../shared/services/petugasService';
import { arsipApi, tahunDari } from '../riwayat/arsipApi';
import { TombolRiwayat } from '../riwayat/TombolRiwayat';
import { downloadFlowAsPdf, type FlowPdfOptions } from '../../../shared/print/downloadPagesAsPdf';
import { RUANG_LINGKUP_OPTIONS, type LabEquipment, type LabRuangLingkup } from '../peralatan/types';
import { Met04Preview } from './Met04Preview';
import { buildMet04Docx } from './buildMet04Docx';
import { CATATAN_ANGIN, RUANG_LINGKUP_DOKUMEN, buildMet04Rows, type Met04Data, type Met04Signer } from './met04Types';

// Template ikut dibundel (bukan diunduh saat dipakai) supaya tetap bisa dibuat saat server terputus.
import templateDataUrl from './template.docx?inline';
const SIGNER_KEY = 'simon_met04_signers';
const todayIso = () => new Date().toISOString().slice(0, 10);

const inputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0052CC] focus:outline-none focus:ring-1 focus:ring-[#0052CC]';
const labelCls = 'block text-[11px] font-bold text-slate-600 mb-1';

const safeName = (s: string) => s.replace(/[\\/:*?"<>|\r\n]+/g, '-').trim();

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

type SignerKey = 'petugas' | 'penanggungJawab' | 'manajerTeknis';
const EMPTY_SIGNER: Met04Signer = { name: '', nip: '' };

/** Penandatangan terakhir diingat di browser ini supaya tidak diketik ulang tiap kali. */
const loadSigners = (): Record<SignerKey, Met04Signer> => {
  const empty = { petugas: EMPTY_SIGNER, penanggungJawab: EMPTY_SIGNER, manajerTeknis: EMPTY_SIGNER };
  try {
    const raw = localStorage.getItem(SIGNER_KEY);
    return raw ? { ...empty, ...JSON.parse(raw) } : empty;
  } catch {
    return empty;
  }
};

const SIGNER_FIELDS: { key: SignerKey; label: string }[] = [
  { key: 'petugas', label: 'Petugas Pengendali Peralatan' },
  { key: 'penanggungJawab', label: 'Penanggung Jawab Ruang Lingkup' },
  { key: 'manajerTeknis', label: 'Manajer Teknis (mengetahui)' },
];

export const DaftarKlasifikasiPage: React.FC<{ form: LaboratoriumForm; onBack: () => void }> = ({ form, onBack }) => {
  const [items, setItems] = useState<LabEquipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Met04Data>(() => ({
    tahun: String(new Date().getFullYear()),
    ruangLingkup: 'SUHU',
    lokasi: 'Jayapura',
    tanggal: todayIso(),
    catatan: '',
    sertakanNonBaik: true,
    ...loadSigners(),
  }));
  const [busy, setBusy] = useState<'pdf' | 'docx' | 'riwayat' | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const [petugas, setPetugas] = useState<PetugasItem[]>(() => petugasService.getAll());

  useEffect(() => {
    apiClient.labEquipment
      .getAll()
      .then(setItems)
      .catch((e) => setError(e instanceof Error ? e.message : 'Gagal memuat daftar peralatan.'))
      .finally(() => setLoading(false));
    petugasService.fetch().then(setPetugas).catch(() => undefined);
  }, []);

  useEffect(() => {
    try {
      const { petugas: p, penanggungJawab, manajerTeknis } = data;
      localStorage.setItem(SIGNER_KEY, JSON.stringify({ petugas: p, penanggungJawab, manajerTeknis }));
    } catch {
      /* penyimpanan browser tidak tersedia: abaikan */
    }
  }, [data.petugas, data.penanggungJawab, data.manajerTeknis]);

  const set = <K extends keyof Met04Data>(key: K, value: Met04Data[K]) => setData((prev) => ({ ...prev, [key]: value }));

  const setScope = (scope: LabRuangLingkup) =>
    setData((prev) => ({ ...prev, ruangLingkup: scope, catatan: scope === 'ANGIN' ? CATATAN_ANGIN : '' }));

  /** Memilih nama yang ada di Master Petugas mengisi NIP-nya otomatis. */
  const setSigner = (key: SignerKey, patch: Partial<Met04Signer>) =>
    setData((prev) => {
      const next = { ...prev[key], ...patch };
      if (patch.name !== undefined) {
        const match = petugas.find((p) => p.name.trim().toLowerCase() === patch.name!.trim().toLowerCase());
        if (match?.nip) next.nip = match.nip;
      }
      return { ...prev, [key]: next };
    });

  const rows = useMemo(() => buildMet04Rows(items, data.ruangLingkup, data.sertakanNonBaik), [items, data.ruangLingkup, data.sertakanNonBaik]);
  const alatCount = rows.filter((r) => !r.kosong).length;
  const emptyKlas = [...new Set(rows.filter((r) => r.kosong).map((r) => r.klasifikasi))];

  const baseName = `F-IKA-6.4.1-MET-04 Daftar Klasifikasi Peralatan Standar ${safeName(RUANG_LINGKUP_DOKUMEN[data.ruangLingkup])} ${safeName(data.tahun)}`.trim();

  const buatDocx = async (): Promise<Uint8Array> => {
    const template = Uint8Array.from(atob(templateDataUrl.slice(templateDataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    return buildMet04Docx(template, data, items);
  };

  const opsiPdf = (): FlowPdfOptions => {
    const element = previewRef.current;
    if (!element) throw new Error('Pratinjau belum siap.');
    return {
      element,
      filename: `${baseName}.pdf`,
      orientation: 'portrait',
      marginMm: 20,
      cloneCss: 'width:100%;max-width:none;min-height:0;padding:0;margin:0;border:none;box-shadow:none;',
      footerSelector: '.pdf-footer',
      repeatHeaderSelector: '.pdf-kop',
    };
  };

  const run = async (kind: 'pdf' | 'docx' | 'riwayat') => {
    if (alatCount === 0) {
      setError('Belum ada alat untuk ruang lingkup ini. Tambahkan dulu di tab Daftar Peralatan.');
      return;
    }
    setError(null);
    setInfo(null);
    setBusy(kind);
    try {
      if (kind === 'docx') {
        downloadBlob(new Blob([(await buatDocx()) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), `${baseName}.docx`);
      } else {
        if (kind === 'pdf') {
          await downloadFlowAsPdf(opsiPdf());
        } else {
          // Simpan ke riwayat: PDF ditangkap (tidak diunduh) lalu dikirim bersama Word ke server.
          const hasil: { pdf?: Blob } = {};
          await downloadFlowAsPdf({ ...opsiPdf(), onBlob: (b) => { hasil.pdf = b; } });
          if (!hasil.pdf) throw new Error('PDF gagal dibuat.');
          await arsipApi.save({ formCode: form.code, title: form.title, label: RUANG_LINGKUP_DOKUMEN[data.ruangLingkup], year: tahunDari(data.tahun) }, hasil.pdf, await buatDocx());
          setInfo('Tersimpan ke riwayat.');
        }
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Gagal membuat dokumen. Coba lagi.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke daftar formulir"
            className="mt-0.5 p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {form.code} · {form.title}
            </h2>
            <p className="text-xs text-slate-500 mt-1">Tabel terisi otomatis dari tab Daftar Peralatan. Pilih ruang lingkup, lengkapi penandatangan.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => run('pdf')}
            disabled={busy !== null || loading}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#0052CC] hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-bold rounded-xl cursor-pointer disabled:cursor-not-allowed"
          >
            {busy === 'pdf' ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
            {busy === 'pdf' ? 'Membuat PDF...' : 'Unduh PDF'}
          </button>
          <button
            type="button"
            onClick={() => run('docx')}
            disabled={busy !== null || loading}
            className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 border border-slate-300 text-xs font-bold rounded-xl cursor-pointer disabled:cursor-not-allowed"
          >
            {busy === 'docx' ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            Unduh Word
          </button>
          <TombolRiwayat busy={busy === 'riwayat'} disabled={busy !== null || loading} onClick={() => run('riwayat')} info={info} />
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
        <div>
          <span className={labelCls}>Ruang Lingkup</span>
          <div className="flex flex-wrap gap-2">
            {RUANG_LINGKUP_OPTIONS.map((o) => {
              const on = data.ruangLingkup === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setScope(o.value)}
                  className={`px-4 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${on ? 'bg-[#0052CC] text-white border-[#0052CC]' : 'bg-white text-slate-600 border-slate-300 hover:border-[#0052CC]'}`}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            {loading ? 'Memuat daftar peralatan...' : `${alatCount} alat ditemukan untuk ruang lingkup ini.`}
            {!loading && alatCount > 0 && emptyKlas.length > 0 && ` Klasifikasi tanpa alat: ${emptyKlas.join(', ')} (baris dibiarkan kosong).`}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className={labelCls} htmlFor="met-tahun">Tahun</label>
            <input id="met-tahun" className={inputCls} value={data.tahun} onChange={(e) => set('tahun', e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="met-lokasi">Lokasi</label>
            <input id="met-lokasi" className={inputCls} value={data.lokasi} onChange={(e) => set('lokasi', e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="met-tanggal">Tanggal</label>
            <input id="met-tanggal" type="date" className={inputCls} value={data.tanggal} onChange={(e) => set('tanggal', e.target.value)} />
          </div>
          <label className="flex items-end gap-2 pb-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={data.sertakanNonBaik}
              onChange={(e) => set('sertakanNonBaik', e.target.checked)}
              className="mb-0.5 accent-[#0052CC]"
            />
            Sertakan alat Dalam Perbaikan / Rusak
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SIGNER_FIELDS.map(({ key, label }) => (
            <div key={key} className="space-y-2">
              <div>
                <label className={labelCls} htmlFor={`met-${key}-nama`}>{label}</label>
                <input
                  id={`met-${key}-nama`}
                  list="met-petugas-list"
                  placeholder="Nama lengkap dan gelar"
                  className={inputCls}
                  value={data[key].name}
                  onChange={(e) => setSigner(key, { name: e.target.value })}
                />
              </div>
              <input
                aria-label={`NIP ${label}`}
                placeholder="NIP"
                className={inputCls}
                value={data[key].nip}
                onChange={(e) => setSigner(key, { nip: e.target.value })}
              />
            </div>
          ))}
        </div>
        <datalist id="met-petugas-list">
          {petugas.map((p) => (
            <option key={p.id} value={p.name} />
          ))}
        </datalist>

        <div>
          <label className={labelCls} htmlFor="met-catatan">Catatan di bawah tabel (opsional)</label>
          <input id="met-catatan" className={inputCls} value={data.catatan} onChange={(e) => set('catatan', e.target.value)} />
        </div>
      </section>

      <section aria-label="Pratinjau dokumen">
        <h3 className="text-sm font-bold text-slate-900 mb-3">Pratinjau</h3>
        <div className="bg-slate-100 rounded-2xl border border-slate-200 p-4 md:p-8 overflow-x-auto">
          <Met04Preview ref={previewRef} data={data} items={items} />
        </div>
      </section>
    </div>
  );
};