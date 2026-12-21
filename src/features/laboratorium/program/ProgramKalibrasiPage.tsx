import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FileDown, FileText, Loader2 } from 'lucide-react';
import type { LaboratoriumForm } from '../laboratoriumForms';
import { apiClient } from '../../../shared/api';
import { petugasService, type PetugasItem } from '../../../shared/services/petugasService';
import { arsipApi, tahunDari } from '../riwayat/arsipApi';
import { TombolRiwayat } from '../riwayat/TombolRiwayat';
import { downloadFlowAsPdf, type FlowPdfOptions } from '../../../shared/print/downloadPagesAsPdf';
import { KLASIFIKASI_OPTIONS, RUANG_LINGKUP_OPTIONS, type LabEquipment, type LabKlasifikasi, type LabRuangLingkup } from '../peralatan/types';
import { ProgramPreview } from './ProgramPreview';
import { buildProgramDocx } from './buildProgramDocx';
import { PROGRAM_FORMS, pilihAlat, susunBaris, type ProgramData, type ProgramOverride } from './programTypes';
import templateDataUrl from './template.docx?inline';

const SIGNER_KEY = 'simon_program_signers';
const TERTELUSUR_KEY = 'simon_program_tertelusur';
const todayIso = () => new Date().toISOString().slice(0, 10);

const inputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0052CC] focus:outline-none focus:ring-1 focus:ring-[#0052CC]';
const labelCls = 'block text-[11px] font-bold text-slate-600 mb-1';
const chip = (on: boolean) =>
  `px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${on ? 'bg-[#0052CC] text-white border-[#0052CC]' : 'bg-white text-slate-600 border-slate-300 hover:border-[#0052CC]'}`;

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(key) ?? '{}') };
  } catch {
    return fallback;
  }
};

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

export const ProgramKalibrasiPage: React.FC<{ form: LaboratoriumForm; onBack: () => void }> = ({ form: menu, onBack }) => {
  const form = PROGRAM_FORMS[menu.code];
  const [items, setItems] = useState<LabEquipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ProgramData>(() => ({
    tahun: String(new Date().getFullYear()),
    tempat: 'Jayapura',
    tanggal: todayIso(),
    ruangLingkup: RUANG_LINGKUP_OPTIONS.map((o) => o.value),
    klasifikasi: [...form.klasifikasi],
    sertakanNonBaik: true,
    ...readJson(SIGNER_KEY, { manajerTeknis: '', petugas: '', manajerMutu: '' }),
  }));
  const [ov, setOv] = useState<Record<string, ProgramOverride>>(() =>
    Object.fromEntries(Object.entries(readJson<Record<string, string>>(TERTELUSUR_KEY, {})).map(([id, t]) => [id, { tertelusur: t }]))
  );
  const [busy, setBusy] = useState<'pdf' | 'docx' | 'riwayat' | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [petugas, setPetugas] = useState<PetugasItem[]>(() => petugasService.getAll());
  const previewRef = useRef<HTMLDivElement>(null);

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
      localStorage.setItem(SIGNER_KEY, JSON.stringify({ manajerTeknis: data.manajerTeknis, petugas: data.petugas, manajerMutu: data.manajerMutu }));
    } catch {
      /* penyimpanan browser tidak tersedia: abaikan */
    }
  }, [data.manajerTeknis, data.petugas, data.manajerMutu]);

  useEffect(() => {
    try {
      const t = Object.fromEntries(Object.entries(ov).filter(([, v]) => v.tertelusur).map(([id, v]) => [id, v.tertelusur]));
      localStorage.setItem(TERTELUSUR_KEY, JSON.stringify(t));
    } catch {
      /* abaikan */
    }
  }, [ov]);

  const set = <K extends keyof ProgramData>(key: K, value: ProgramData[K]) => setData((p) => ({ ...p, [key]: value }));
  const toggle = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const ubah = (id: string, patch: ProgramOverride) => setOv((p) => ({ ...p, [id]: { ...p[id], ...patch } }));

  const alat = useMemo(() => pilihAlat(items, data, form), [items, data.ruangLingkup, data.klasifikasi, data.sertakanNonBaik, form]);
  const rows = useMemo(() => susunBaris(alat, data, ov), [alat, data, ov]);

  const baseName = `${form.code} Program Kalibrasi ${data.tahun}`;

  const buatDocx = async (): Promise<Uint8Array> => {
    const template = Uint8Array.from(atob(templateDataUrl.slice(templateDataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    return buildProgramDocx(template, form, data, rows);
  };

  const opsiPdf = (): FlowPdfOptions => {
    const element = previewRef.current;
    if (!element) throw new Error('Pratinjau belum siap.');
    return {
      element,
      filename: `${baseName}.pdf`,
      orientation: 'landscape',
      marginMm: 20,
      cloneCss: 'width:100%;max-width:none;min-height:0;padding:0;margin:0;border:none;box-shadow:none;',
      footerSelector: '.pdf-footer',
      repeatHeaderSelector: '.pdf-kop',
    };
  };

  const run = async (kind: 'pdf' | 'docx' | 'riwayat') => {
    if (rows.length === 0) {
      setError('Tidak ada alat untuk pilihan ruang lingkup dan klasifikasi ini.');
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
          await arsipApi.save({ formCode: menu.code, title: menu.title, label: data.klasifikasi.map((k) => KLASIFIKASI_OPTIONS.find((o) => o.value === k)?.label ?? k).join(', '), year: tahunDari(data.tahun) }, hasil.pdf, await buatDocx());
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

  const personil = (key: 'manajerTeknis' | 'petugas' | 'manajerMutu', label: string) => (
    <div>
      <label className={labelCls} htmlFor={`prog-${key}`}>{label}</label>
      <select id={`prog-${key}`} className={inputCls} value={data[key]} onChange={(e) => set(key, e.target.value)}>
        <option value="">Pilih personil</option>
        {data[key] && !petugas.some((p) => p.name === data[key]) && <option value={data[key]}>{data[key]}</option>}
        {petugas.map((p) => <option key={p.id} value={p.name}>{p.jabatan ? `${p.name} (${p.jabatan})` : p.name}</option>)}
      </select>
    </div>
  );

  const field = (key: 'tahun' | 'tempat' | 'tanggal', label: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label className={labelCls} htmlFor={`prog-${key}`}>{label}</label>
      <input id={`prog-${key}`} className={inputCls} value={data[key]} onChange={(e) => set(key, e.target.value)} {...extra} />
    </div>
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Kembali ke daftar formulir" className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer">
            <ArrowLeft size={16} />
          </button>
          <h2 className="text-lg font-bold text-slate-900">{menu.code} · {menu.title}</h2>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => run('pdf')} disabled={busy !== null || loading} className={`${chip(true)} flex items-center gap-1.5 disabled:opacity-60`}>
            {busy === 'pdf' ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />} Unduh PDF
          </button>
          <button type="button" onClick={() => run('docx')} disabled={busy !== null || loading} className={`${chip(false)} flex items-center gap-1.5 disabled:opacity-60`}>
            {busy === 'docx' ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Unduh Word
          </button>
          <TombolRiwayat busy={busy === 'riwayat'} disabled={busy !== null || loading} onClick={() => run('riwayat')} info={info} />
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">{error}</div>}

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
        <div>
          <span className={labelCls}>Ruang Lingkup (boleh lebih dari satu)</span>
          <div className="flex flex-wrap gap-2">
            {RUANG_LINGKUP_OPTIONS.map((o) => (
              <button key={o.value} type="button" aria-pressed={data.ruangLingkup.includes(o.value)} onClick={() => set('ruangLingkup', toggle<LabRuangLingkup>(data.ruangLingkup, o.value))} className={chip(data.ruangLingkup.includes(o.value))}>{o.label}</button>
            ))}
          </div>
        </div>
        {form.klasifikasi.length > 1 && (
          <div>
            <span className={labelCls}>Klasifikasi</span>
            <div className="flex flex-wrap gap-2">
              {KLASIFIKASI_OPTIONS.filter((o) => form.klasifikasi.includes(o.value)).map((o) => (
                <button key={o.value} type="button" aria-pressed={data.klasifikasi.includes(o.value)} onClick={() => set('klasifikasi', toggle<LabKlasifikasi>(data.klasifikasi, o.value))} className={chip(data.klasifikasi.includes(o.value))}>{o.label}</button>
              ))}
            </div>
          </div>
        )}
        <p className="text-[11px] text-slate-500">{loading ? 'Memuat daftar peralatan...' : `${rows.length} alat masuk ke tabel program.`}</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {field('tahun', 'Tahun program', { inputMode: 'numeric', maxLength: 4 })}
          {field('tempat', 'Tempat')}
          {field('tanggal', 'Tanggal', { type: 'date' })}
          {personil('manajerTeknis', 'Manajer Teknis')}
          {personil('petugas', 'Petugas Pengendali Peralatan')}
          {personil('manajerMutu', 'Manajer Mutu')}
          <label className="flex items-end gap-2 pb-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={data.sertakanNonBaik} onChange={(e) => set('sertakanNonBaik', e.target.checked)} className="mb-0.5 accent-[#0052CC]" />
            Sertakan alat Dalam Perbaikan / Rusak
          </label>
        </div>
        {petugas.length === 0 && <p className="text-[11px] text-amber-700">Daftar personil kosong atau belum termuat. Periksa koneksi server atau Master Petugas.</p>}
      </section>

      {rows.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Isian per alat</h3>
          <p className="text-[11px] text-slate-500 mb-3">Rencana kalibrasi dihitung dari tanggal kalibrasi terakhir dan interval; ubah bila jadwalnya berbeda. "Tertelusur ke" diingat di browser ini.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-slate-700">
              <thead>
                <tr className="border-b border-slate-200 text-left">
                  <th className="py-1.5 pr-3 font-bold">Alat</th>
                  <th className="pr-2 font-bold w-44">Tertelusur ke</th>
                  <th className="pr-2 font-bold w-40">Rencana Kalibrasi</th>
                  <th className="font-bold w-44">Ket</th>
                </tr>
              </thead>
              <tbody>
                {alat.map((a, i) => (
                  <tr key={a.id} className="border-b border-slate-100 align-middle">
                    <td className="py-1.5 pr-3">{rows[i].no}. {rows[i].namaAlat} <span className="text-slate-500">· {rows[i].identitas}</span></td>
                    <td className="pr-2 py-1"><input aria-label={`Tertelusur ke ${rows[i].namaAlat}`} className={inputCls} value={ov[a.id]?.tertelusur ?? ''} onChange={(e) => ubah(a.id, { tertelusur: e.target.value })} /></td>
                    <td className="pr-2 py-1"><input aria-label={`Rencana kalibrasi ${rows[i].namaAlat}`} className={inputCls} value={rows[i].rencana} onChange={(e) => ubah(a.id, { rencana: e.target.value })} /></td>
                    <td className="py-1"><input aria-label={`Keterangan ${rows[i].namaAlat}`} className={inputCls} value={ov[a.id]?.ket ?? ''} onChange={(e) => ubah(a.id, { ket: e.target.value })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section aria-label="Pratinjau dokumen">
        <h3 className="text-sm font-bold text-slate-900 mb-3">Pratinjau</h3>
        <div className="bg-slate-100 rounded-2xl border border-slate-200 p-4 md:p-8 overflow-x-auto">
          <ProgramPreview ref={previewRef} form={form} data={data} rows={rows} />
        </div>
      </section>
    </div>
  );
};