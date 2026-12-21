import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FileDown, FileText, Loader2, Plus, Trash2 } from 'lucide-react';
import type { LaboratoriumForm } from '../laboratoriumForms';
import { petugasService } from '../../../shared/services/petugasService';
import { arsipApi, tahunDari } from '../riwayat/arsipApi';
import { TombolRiwayat } from '../riwayat/TombolRiwayat';
import { downloadFlowAsPdf, type FlowPdfOptions } from '../../../shared/print/downloadPagesAsPdf';
import { PermohonanPreview } from './PermohonanPreview';
import { buildPermohonanDocx } from './buildPermohonanDocx';
import { emptyRow, filledRows, type KejadianRow, type PermohonanPerbaikanData } from './types';

const TEMPLATE_URL = '/dokumen-lab/f-6-4-5/template.docx';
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

export const PermohonanPerbaikanPage: React.FC<{ form: LaboratoriumForm; onBack: () => void }> = ({ form, onBack }) => {
  const [data, setData] = useState<PermohonanPerbaikanData>({
    namaAlat: '',
    tipe: '',
    merk: '',
    rows: [emptyRow()],
    lokasi: 'Jayapura',
    tanggalSurat: todayIso(),
    manajerTeknis: '',
    petugas: '',
  });
  const [busy, setBusy] = useState<'pdf' | 'docx' | 'riwayat' | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const [petugasNames, setPetugasNames] = useState<string[]>(() => petugasService.getAll().map((p) => p.name));
  useEffect(() => {
    petugasService
      .fetch()
      .then((items) => setPetugasNames(items.map((p) => p.name)))
      .catch(() => undefined);
  }, []);

  const set = <K extends keyof PermohonanPerbaikanData>(key: K, value: PermohonanPerbaikanData[K]) =>
    setData((prev) => ({ ...prev, [key]: value }));

  const setRow = (index: number, patch: Partial<KejadianRow>) =>
    setData((prev) => ({ ...prev, rows: prev.rows.map((r, i) => (i === index ? { ...r, ...patch } : r)) }));
  const addRow = () => setData((prev) => ({ ...prev, rows: [...prev.rows, emptyRow()] }));
  const removeRow = (index: number) =>
    setData((prev) => ({ ...prev, rows: prev.rows.length > 1 ? prev.rows.filter((_, i) => i !== index) : prev.rows }));

  const missing = useMemo(() => {
    const list: string[] = [];
    if (!data.namaAlat.trim()) list.push('Nama Alat');
    if (filledRows(data.rows).length === 0) list.push('minimal satu baris kejadian');
    return list;
  }, [data]);

  const baseName = `F.6.4.5 Permohonan Perbaikan ${safeName(data.namaAlat) || 'Alat'}`;

  const buatDocx = async (): Promise<Uint8Array> => {
    const res = await fetch(TEMPLATE_URL);
    if (!res.ok) throw new Error('Template Word tidak ditemukan.');
    return buildPermohonanDocx(new Uint8Array(await res.arrayBuffer()), data);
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
    if (missing.length) {
      setError(`Lengkapi dulu: ${missing.join(', ')}.`);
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
          await arsipApi.save({ formCode: form.code, title: form.title, label: data.namaAlat, year: tahunDari(data.tanggalSurat) }, hasil.pdf, await buatDocx());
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
            <p className="text-xs text-slate-500 mt-1">Isi kolom di bawah. Dokumen resmi terbentuk otomatis.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => run('pdf')}
            disabled={busy !== null}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#0052CC] hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-bold rounded-xl cursor-pointer disabled:cursor-not-allowed"
          >
            {busy === 'pdf' ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
            {busy === 'pdf' ? 'Membuat PDF...' : 'Unduh PDF'}
          </button>
          <button
            type="button"
            onClick={() => run('docx')}
            disabled={busy !== null}
            className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 border border-slate-300 text-xs font-bold rounded-xl cursor-pointer disabled:cursor-not-allowed"
          >
            {busy === 'docx' ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            Unduh Word
          </button>
          <TombolRiwayat busy={busy === 'riwayat'} disabled={busy !== null} onClick={() => run('riwayat')} info={info} />
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className={labelCls} htmlFor="pp-nama">Nama Alat</label>
            <input id="pp-nama" className={inputCls} value={data.namaAlat} onChange={(e) => set('namaAlat', e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="pp-tipe">Tipe</label>
            <input id="pp-tipe" className={inputCls} value={data.tipe} onChange={(e) => set('tipe', e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="pp-merk">Merk</label>
            <input id="pp-merk" className={inputCls} value={data.merk} onChange={(e) => set('merk', e.target.value)} />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Kejadian</h3>
            <p className="text-[11px] text-slate-500">Ketik *teks* untuk mencetak miring, misalnya *Logger*.</p>
          </div>
          {data.rows.map((row, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Kejadian {i + 1}</span>
                {data.rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(i)}
                    aria-label={`Hapus kejadian ${i + 1}`}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
                <div>
                  <label className={labelCls} htmlFor={`pp-tgl-${i}`}>Tanggal</label>
                  <input id={`pp-tgl-${i}`} type="date" className={inputCls} value={row.tanggal} onChange={(e) => setRow(i, { tanggal: e.target.value })} />
                </div>
                <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                  {(
                    [
                      ['kejadian', 'Kejadian'],
                      ['tindakan', 'Tindakan'],
                      ['keterangan', 'Keterangan'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className={labelCls} htmlFor={`pp-${key}-${i}`}>{label}</label>
                      <textarea
                        id={`pp-${key}-${i}`}
                        rows={5}
                        className={`${inputCls} resize-y`}
                        value={row[key]}
                        onChange={(e) => setRow(i, { [key]: e.target.value })}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={addRow}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#0052CC] border border-dashed border-[#0052CC]/50 rounded-xl hover:bg-blue-50 cursor-pointer"
          >
            <Plus size={15} /> Tambah kejadian
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className={labelCls} htmlFor="pp-lokasi">Lokasi</label>
            <input id="pp-lokasi" className={inputCls} value={data.lokasi} onChange={(e) => set('lokasi', e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="pp-tglsurat">Tanggal surat</label>
            <input id="pp-tglsurat" type="date" className={inputCls} value={data.tanggalSurat} onChange={(e) => set('tanggalSurat', e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="pp-manajer">Manajer Teknis (mengetahui)</label>
            <input id="pp-manajer" list="pp-petugas-list" className={inputCls} value={data.manajerTeknis} onChange={(e) => set('manajerTeknis', e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="pp-petugas">Petugas Pengendali Peralatan</label>
            <input id="pp-petugas" list="pp-petugas-list" className={inputCls} value={data.petugas} onChange={(e) => set('petugas', e.target.value)} />
          </div>
        </div>
        <datalist id="pp-petugas-list">
          {petugasNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </section>

      <section aria-label="Pratinjau dokumen">
        <h3 className="text-sm font-bold text-slate-900 mb-3">Pratinjau</h3>
        <div className="bg-slate-100 rounded-2xl border border-slate-200 p-4 md:p-8 overflow-x-auto">
          <PermohonanPreview ref={previewRef} data={data} />
        </div>
      </section>
    </div>
  );
};