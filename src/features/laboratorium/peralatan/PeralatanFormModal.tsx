import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  KLASIFIKASI_OPTIONS,
  RUANG_LINGKUP_OPTIONS,
  STATUS_OPTIONS,
  type LabEquipment,
  type LabEquipmentInput,
  type LabRuangLingkup,
} from './types';

const inputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0052CC] focus:outline-none focus:ring-1 focus:ring-[#0052CC]';
const labelCls = 'block text-[11px] font-bold text-slate-600 mb-1';

/** Tanggal hari ini menurut WIT (sama dengan server). */
const hariIni = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jayapura' });

const emptyInput = (): LabEquipmentInput => ({
  klasifikasi: 'KERJA',
  ruangLingkup: [],
  namaAlat: '',
  merk: '',
  tipe: '',
  nomorSeri: '',
  lokasi: '',
  tanggalKalibrasi: null,
  intervalKalibrasi: '1 Tahun',
  status: 'BAIK',
  statusSejak: hariIni(),
  catatan: '',
});

interface Props {
  initial: LabEquipment | null;
  onSave: (input: LabEquipmentInput) => Promise<void>;
  onClose: () => void;
}

export const PeralatanFormModal: React.FC<Props> = ({ initial, onSave, onClose }) => {
  const [form, setForm] = useState<LabEquipmentInput>(() => {
    if (!initial) return emptyInput();
    const { id: _id, statusLogs: _logs, createdAt: _created, ...rest } = initial;
    return { ...rest, catatan: rest.catatan ?? '' };
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof LabEquipmentInput>(key: K, value: LabEquipmentInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const toggleScope = (v: LabRuangLingkup) =>
    set('ruangLingkup', form.ruangLingkup.includes(v) ? form.ruangLingkup.filter((x) => x !== v) : [...form.ruangLingkup, v]);

  const submit = async () => {
    if (!form.namaAlat.trim()) return setError('Nama alat wajib diisi.');
    if (form.ruangLingkup.length === 0) return setError('Pilih minimal satu ruang lingkup.');
    setSaving(true);
    setError(null);
    try {
      // "Berlaku sejak" tidak lagi diisi manual: status yang tidak berubah mempertahankan tanggal lamanya,
      // status yang berubah berlaku sejak hari ini.
      const statusSejak = initial && form.status === initial.status ? initial.statusSejak : hariIni();
      await onSave({ ...form, statusSejak, tanggalKalibrasi: form.tanggalKalibrasi || null });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2000] bg-slate-900/60 flex items-center justify-center p-4"
      onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose()}
    >
      <div role="dialog" aria-modal="true" className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">{initial ? 'Ubah Peralatan Standar' : 'Tambah Peralatan Standar'}</h3>
          <button type="button" onClick={onClose} disabled={saving} className="text-slate-400 hover:text-slate-700" aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Klasifikasi Standar</label>
            <select className={inputCls} value={form.klasifikasi} onChange={(e) => set('klasifikasi', e.target.value as LabEquipmentInput['klasifikasi'])}>
              {KLASIFIKASI_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Nama Alat</label>
            <input className={inputCls} value={form.namaAlat} onChange={(e) => set('namaAlat', e.target.value)} placeholder="Termometer Digital" />
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Ruang Lingkup (boleh lebih dari satu)</label>
            <div className="flex flex-wrap gap-2">
              {RUANG_LINGKUP_OPTIONS.map((o) => {
                const on = form.ruangLingkup.includes(o.value);
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleScope(o.value)}
                    className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${on ? 'bg-[#0052CC] text-white border-[#0052CC]' : 'bg-white text-slate-600 border-slate-300 hover:border-[#0052CC]'}`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className={labelCls}>Merek</label>
            <input className={inputCls} value={form.merk} onChange={(e) => set('merk', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Tipe</label>
            <textarea rows={2} className={inputCls} value={form.tipe} onChange={(e) => set('tipe', e.target.value)} placeholder={'Display: 1502A\nSensor: 5627A'} />
          </div>
          <div>
            <label className={labelCls}>Nomor Seri</label>
            <textarea rows={2} className={inputCls} value={form.nomorSeri} onChange={(e) => set('nomorSeri', e.target.value)} placeholder={'Display: B28147\nSensor: 882428'} />
          </div>
          <div>
            <label className={labelCls}>Interval Kalibrasi</label>
            <input className={inputCls} value={form.intervalKalibrasi} onChange={(e) => set('intervalKalibrasi', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Tanggal Terakhir Kalibrasi</label>
            <input type="date" className={inputCls} value={form.tanggalKalibrasi ?? ''} onChange={(e) => set('tanggalKalibrasi', e.target.value || null)} />
          </div>

          <div>
            <label className={labelCls}>Status Alat</label>
            <select className={inputCls} value={form.status} onChange={(e) => set('status', e.target.value as LabEquipmentInput['status'])}>
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Lokasi</label>
            <input className={inputCls} value={form.lokasi} onChange={(e) => set('lokasi', e.target.value)} placeholder="Ruang Kalibrasi Suhu Udara" />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Catatan (mis. penyebab rusak / vendor perbaikan)</label>
            <textarea rows={2} className={inputCls} value={form.catatan ?? ''} onChange={(e) => set('catatan', e.target.value)} />
          </div>
        </div>

        {error && <p className="mx-5 mb-3 text-xs font-semibold text-red-600 whitespace-pre-line">{error}</p>}

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-200">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 border border-slate-300 hover:bg-slate-50">
            Batal
          </button>
          <button type="button" onClick={submit} disabled={saving} className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0052CC] hover:bg-[#0747A6] disabled:opacity-60">
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  );
};