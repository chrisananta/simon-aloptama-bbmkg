import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FileDown, FileText, Loader2 } from 'lucide-react';
import type { LaboratoriumForm } from '../laboratoriumForms';
import { apiClient } from '../../../shared/api';
import { petugasService, type PetugasItem } from '../../../shared/services/petugasService';
import { arsipApi, tahunDari } from '../riwayat/arsipApi';
import { TombolRiwayat } from '../riwayat/TombolRiwayat';
import { downloadFlowAsPdf, type FlowPdfOptions } from '../../../shared/print/downloadPagesAsPdf';
import { KLASIFIKASI_OPTIONS, RUANG_LINGKUP_OPTIONS, labelOf, type LabEquipment, type LabKlasifikasi, type LabRuangLingkup } from '../peralatan/types';
import { F644Preview, FISIK, FUNGSI } from './F644Preview';
import { buildF644Docx } from './buildF644Docx';
import { KESIMPULAN, alatInfo, defaultLokasi, hasilAlat, ketItem, pilihAlat, type F644Data, type F644Hasil } from './f644Types';
import templateDataUrl from './template.docx?inline';

const SIGNER_KEY = 'simon_f644_signers';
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

const loadSigners = () => {
  const empty = { manajerTeknis: '', petugas: '' };
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(SIGNER_KEY) ?? '{}') };
  } catch {
    return empty;
  }
};

const chip = (on: boolean) =>
  `px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${on ? 'bg-[#0052CC] text-white border-[#0052CC]' : 'bg-white text-slate-600 border-slate-300 hover:border-[#0052CC]'}`;

export const PengecekanFungsiPage: React.FC<{ form: LaboratoriumForm; onBack: () => void }> = ({ form, onBack }) => {
  const [items, setItems] = useState<LabEquipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<F644Data>(() => ({
    ruangLingkup: 'SUHU',
    klasifikasi: ['KERJA'],
    tempat: 'Jayapura',
    tanggal: todayIso(),
    lokasi: defaultLokasi('SUHU'),
    isiOtomatis: true,
    hasil: {},
    ...loadSigners(),
  }));
  const [busy, setBusy] = useState<'pdf' | 'docx' | 'riwayat' | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [petugas, setPetugas] = useState<PetugasItem[]>(() => petugasService.getAll());
  const previewRef = useRef<HTMLDivElement>(null);
  const [cetak, setCetak] = useState(false);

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
      localStorage.setItem(SIGNER_KEY, JSON.stringify({ manajerTeknis: data.manajerTeknis, petugas: data.petugas }));
    } catch {
      /* penyimpanan browser tidak tersedia: abaikan */
    }
  }, [data.manajerTeknis, data.petugas]);

  const set = <K extends keyof F644Data>(key: K, value: F644Data[K]) => setData((p) => ({ ...p, [key]: value }));
  const setScope = (r: LabRuangLingkup) => setData((p) => ({ ...p, ruangLingkup: r, lokasi: defaultLokasi(r) }));
  const toggle = (k: LabKlasifikasi) =>
    setData((p) => ({ ...p, klasifikasi: p.klasifikasi.includes(k) ? p.klasifikasi.filter((x) => x !== k) : [...p.klasifikasi, k] }));

  const ubah = (id: string, patch: Partial<F644Hasil>) =>
    setData((p) => ({ ...p, hasil: { ...p.hasil, [id]: { ...p.hasil[id], ...patch } } }));

  const alat = useMemo(() => pilihAlat(items, data), [items, data.ruangLingkup, data.klasifikasi]);

  const baseName = `F.6.4.4 Pengecekan Fungsi dan Fisik Alat ${labelOf(RUANG_LINGKUP_OPTIONS, data.ruangLingkup)} ${data.tanggal}`;

  const buatDocx = async (): Promise<Uint8Array> => {
    const template = Uint8Array.from(atob(templateDataUrl.slice(templateDataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    return buildF644Docx(template, data, alat);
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
      pageBreakBeforeSelector: '.f644-baru',
    };
  };

  const run = async (kind: 'pdf' | 'docx' | 'riwayat') => {
    if (alat.length === 0) {
      setError('Tidak ada alat untuk ruang lingkup dan klasifikasi yang dipilih.');
      return;
    }
    setError(null);
    setInfo(null);
    setBusy(kind);
    try {
      if (kind === 'docx') {
        downloadBlob(new Blob([(await buatDocx()) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), `${baseName}.docx`);
      } else {
        // Hilangkan jarak pemisah layar supaya setiap halaman identik, lalu tunggu tampilan diperbarui.
        setCetak(true);
        await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
        if (kind === 'pdf') {
          await downloadFlowAsPdf(opsiPdf());
        } else {
          // Simpan ke riwayat: PDF ditangkap (tidak diunduh) lalu dikirim bersama Word ke server.
          const hasil: { pdf?: Blob } = {};
          await downloadFlowAsPdf({ ...opsiPdf(), onBlob: (b) => { hasil.pdf = b; } });
          if (!hasil.pdf) throw new Error('PDF gagal dibuat.');
          await arsipApi.save({ formCode: form.code, title: form.title, label: `${labelOf(RUANG_LINGKUP_OPTIONS, data.ruangLingkup)} · ${data.klasifikasi.map((k) => labelOf(KLASIFIKASI_OPTIONS, k)).join(', ')}`, year: tahunDari(data.tanggal) }, hasil.pdf, await buatDocx());
          setInfo('Tersimpan ke riwayat.');
        }
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Gagal membuat dokumen. Coba lagi.');
    } finally {
      setCetak(false);
      setBusy(null);
    }
  };

  const field = (key: 'tempat' | 'tanggal' | 'lokasi', label: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label className={labelCls} htmlFor={`f644-${key}`}>{label}</label>
      <input id={`f644-${key}`} className={inputCls} value={data[key]} onChange={(e) => set(key, e.target.value)} {...extra} />
    </div>
  );

  /** Pilihan diambil dari daftar personil (Master Petugas). */
  const personil = (key: 'manajerTeknis' | 'petugas', label: string) => (
    <div>
      <label className={labelCls} htmlFor={`f644-${key}`}>{label}</label>
      <select id={`f644-${key}`} className={inputCls} value={data[key]} onChange={(e) => set(key, e.target.value)}>
        <option value="">Pilih personil</option>
        {data[key] && !petugas.some((p) => p.name === data[key]) && <option value={data[key]}>{data[key]}</option>}
        {petugas.map((p) => <option key={p.id} value={p.name}>{p.jabatan ? `${p.name} (${p.jabatan})` : p.name}</option>)}
      </select>
    </div>
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Kembali ke daftar formulir" className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer">
            <ArrowLeft size={16} />
          </button>
          <h2 className="text-lg font-bold text-slate-900">{form.code} · {form.title}</h2>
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
          <span className={labelCls}>Ruang Lingkup</span>
          <div className="flex flex-wrap gap-2">
            {RUANG_LINGKUP_OPTIONS.map((o) => (
              <button key={o.value} type="button" aria-pressed={data.ruangLingkup === o.value} onClick={() => setScope(o.value)} className={chip(data.ruangLingkup === o.value)}>{o.label}</button>
            ))}
          </div>
        </div>
        <div>
          <span className={labelCls}>Klasifikasi (boleh lebih dari satu)</span>
          <div className="flex flex-wrap gap-2">
            {KLASIFIKASI_OPTIONS.map((o) => (
              <button key={o.value} type="button" aria-pressed={data.klasifikasi.includes(o.value)} onClick={() => toggle(o.value)} className={chip(data.klasifikasi.includes(o.value))}>{o.label}</button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">{loading ? 'Memuat daftar peralatan...' : `${alat.length} alat, masing-masing satu halaman.`}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {field('tempat', 'Tempat')}
          {field('tanggal', 'Tanggal', { type: 'date' })}
          {field('lokasi', 'Lokasi bawaan (bila alat belum punya lokasi)')}
          {personil('manajerTeknis', 'Manajer Teknis')}
          {personil('petugas', 'Petugas Pengendali Peralatan')}
          <label className="flex items-end gap-2 pb-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={data.isiOtomatis} onChange={(e) => set('isiOtomatis', e.target.checked)} className="mb-0.5 accent-[#0052CC]" />
            Isi otomatis hasil baik untuk alat berstatus Baik
          </label>
        </div>
        {petugas.length === 0 && <p className="text-[11px] text-amber-700">Daftar personil kosong atau belum termuat. Periksa koneksi server atau Master Petugas.</p>}
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2">
        <h3 className="text-sm font-bold text-slate-900">Hasil per alat</h3>
        <p className="text-[11px] text-slate-500">Buka alat, lalu centang hasilnya. Klik centang sekali lagi untuk mengosongkan.</p>
        {alat.map((a) => {
          const h = hasilAlat(data, a);
          const bagian = [
            { key: 'fisik' as const, judul: 'A. Pemeriksaan Fisik', baris: FISIK.map((f) => [f, 'Ya', 'Tidak']) },
            { key: 'fungsi' as const, judul: 'B. Pemeriksaan Fungsi', baris: FUNGSI.map(([item, ya, tidak]) => [item, ya, tidak]) },
          ];
          const pilih = (key: 'fisik' | 'fungsi', n: number, v: boolean) =>
            ubah(a.id, { [key]: h[key].map((x, i) => (i !== n ? x : x === v ? null : v)) });
          return (
            <details key={a.id} className="rounded-xl border border-slate-200 px-3 py-2">
              <summary className="text-xs font-semibold text-slate-800 cursor-pointer">
                {a.namaAlat} · {alatInfo(a, data.ruangLingkup)[2][1]}
                <span className="ml-2 font-normal text-slate-500">{h.kesimpulan === null ? 'Belum diisi' : KESIMPULAN[h.kesimpulan]}</span>
              </summary>
              <div className="mt-3 space-y-4">
                <button type="button" className={chip(false)} onClick={() => ubah(a.id, { fisik: Array(6).fill(true), fungsi: Array(5).fill(true), kesimpulan: 0, catatan: '-' })}>
                  Tandai semua baik
                </button>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {bagian.map(({ key, judul, baris }) => (
                    <table key={key} className="w-full self-start text-xs text-slate-700">
                      <thead>
                        <tr className="border-b border-slate-200 text-left">
                          <th className="py-1.5 font-bold">{judul}</th>
                          <th className="w-24 font-bold">Sesuai</th>
                          <th className="w-24 font-bold">Tidak</th>
                        </tr>
                      </thead>
                      <tbody>
                        {baris.map(([item, ya, tidak], n) => (
                          <React.Fragment key={item}>
                          <tr className="border-b border-slate-100">
                            <td className="py-1.5 pr-3">{n + 1}. {item}</td>
                            {([[true, ya], [false, tidak]] as const).map(([v, label]) => (
                              <td key={String(v)}>
                                <label className="flex items-center gap-1.5 py-1 cursor-pointer">
                                  <input type="checkbox" aria-label={`${item}: ${label}`} checked={h[key][n] === v} onChange={() => pilih(key, n, v)} className="w-4 h-4 accent-[#0052CC]" />
                                  {label}
                                </label>
                              </td>
                            ))}
                          </tr>
                          {h[key][n] === false && (
                            <tr className="border-b border-slate-100">
                              <td colSpan={3} className="pb-2">
                                <input
                                  aria-label={`Keterangan ${item}`}
                                  placeholder="Keterangan (tercetak di kolom Keterangan)"
                                  className={inputCls}
                                  value={h[`${key}Ket`][n] ?? ''}
                                  onChange={(e) => ubah(a.id, { [`${key}Ket`]: h[`${key}Ket`].map((x, i) => (i === n ? e.target.value : x)) })}
                                />
                              </td>
                            </tr>
                          )}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  ))}
                </div>
                <fieldset>
                  <legend className={labelCls}>C. Kesimpulan</legend>
                  <div className="flex flex-wrap gap-4">
                    {KESIMPULAN.map((k, n) => (
                      <label key={k} className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                        <input type="checkbox" checked={h.kesimpulan === n} onChange={() => ubah(a.id, { kesimpulan: h.kesimpulan === n ? null : n })} className="w-4 h-4 accent-[#0052CC]" />
                        {k}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls} htmlFor={`catatan-${a.id}`}>Catatan/Tindakan</label>
                    <input id={`catatan-${a.id}`} className={inputCls} value={h.catatan} onChange={(e) => ubah(a.id, { catatan: e.target.value })} />
                  </div>
                  <div>
                    <label className={labelCls} htmlFor={`lokasi-${a.id}`}>Lokasi alat ini</label>
                    <input id={`lokasi-${a.id}`} placeholder={a.lokasi?.trim() || data.lokasi} className={inputCls} value={data.hasil[a.id]?.lokasi ?? ''} onChange={(e) => ubah(a.id, { lokasi: e.target.value })} />
                  </div>
                </div>
              </div>
            </details>
          );
        })}
      </section>

      <section aria-label="Pratinjau dokumen">
        <h3 className="text-sm font-bold text-slate-900 mb-3">Pratinjau</h3>
        <div className="bg-slate-100 rounded-2xl border border-slate-200 p-4 md:p-8 overflow-x-auto">
          <F644Preview ref={previewRef} data={data} alat={alat} cetak={cetak} />
        </div>
      </section>
    </div>
  );
};