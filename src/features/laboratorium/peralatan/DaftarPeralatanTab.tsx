import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { apiClient } from '../../../shared/api';
import { ConfirmDialog } from '../../../shared/components/modals/ConfirmDialog';
import { PeralatanFormModal } from './PeralatanFormModal';
import {
  KLASIFIKASI_OPTIONS,
  RUANG_LINGKUP_OPTIONS,
  STATUS_OPTIONS,
  formatTanggalPanjang,
  labelOf,
  type LabEquipment,
  type LabEquipmentInput,
  type LabStatus,
} from './types';

const selectCls =
  'rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0052CC] focus:outline-none focus:ring-1 focus:ring-[#0052CC]';

const KLASIFIKASI_BADGE: Record<string, string> = {
  PRIMER: 'bg-blue-50 text-blue-700 border-blue-200',
  KERJA: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  TRANSFER: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  CEK: 'bg-slate-100 text-slate-700 border-slate-200',
};

interface Props {
  /** Hanya Admin Inskal / Super Admin yang boleh menambah, mengubah, dan menghapus. */
  canEdit: boolean;
}

export const DaftarPeralatanTab: React.FC<Props> = ({ canEdit }) => {
  const [items, setItems] = useState<LabEquipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [scope, setScope] = useState('');
  const [klas, setKlas] = useState('');
  const [statusFilter, setStatusFilter] = useState<LabStatus | ''>('');

  const [formTarget, setFormTarget] = useState<LabEquipment | 'new' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LabEquipment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await apiClient.labEquipment.getAll());
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(
    () => ({
      total: items.length,
      BAIK: items.filter((i) => i.status === 'BAIK').length,
      DALAM_PERBAIKAN: items.filter((i) => i.status === 'DALAM_PERBAIKAN').length,
      RUSAK: items.filter((i) => i.status === 'RUSAK').length,
    }),
    [items],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (statusFilter && i.status !== statusFilter) return false;
      if (klas && i.klasifikasi !== klas) return false;
      if (scope && !i.ruangLingkup.includes(scope as never)) return false;
      if (!q) return true;
      return [i.namaAlat, i.merk, i.tipe, i.nomorSeri].some((v) => v.toLowerCase().includes(q));
    });
  }, [items, search, scope, klas, statusFilter]);

  const handleSave = async (input: LabEquipmentInput) => {
    if (formTarget && formTarget !== 'new') await apiClient.labEquipment.update(formTarget.id, input);
    else await apiClient.labEquipment.add(input);
    setFormTarget(null);
    await load();
  };

  const handleStatus = async (item: LabEquipment, status: LabStatus) => {
    if (status === item.status) return;
    try {
      await apiClient.labEquipment.setStatus(item.id, status);
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Gagal mengubah status.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await apiClient.labEquipment.delete(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Gagal menghapus peralatan.');
    } finally {
      setIsDeleting(false);
    }
  };

  const summaryCards: { key: LabStatus | ''; label: string; value: number; cls: string }[] = [
    { key: '', label: 'Total Alat', value: counts.total, cls: 'text-slate-900' },
    { key: 'BAIK', label: 'Baik', value: counts.BAIK, cls: 'text-emerald-600' },
    { key: 'DALAM_PERBAIKAN', label: 'Dalam Perbaikan', value: counts.DALAM_PERBAIKAN, cls: 'text-amber-600' },
    { key: 'RUSAK', label: 'Rusak', value: counts.RUSAK, cls: 'text-red-600' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryCards.map((c) => {
          const active = statusFilter === c.key;
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => setStatusFilter(active && c.key !== '' ? '' : c.key)}
              aria-pressed={active}
              className={`text-left bg-white rounded-2xl border p-4 shadow-sm transition-colors hover:border-[#0052CC] ${active ? 'border-[#0052CC] ring-1 ring-[#0052CC]' : 'border-slate-200'}`}
            >
              <div className={`text-2xl font-extrabold ${c.cls}`}>{c.value}</div>
              <div className="text-xs font-semibold text-slate-500 mt-0.5">{c.label}</div>
            </button>
          );
        })}
      </div>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className={`${selectCls} pl-8 w-52`}
                placeholder="Cari nama, merek, tipe, no. seri"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select className={selectCls} value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Filter ruang lingkup">
              <option value="">Semua ruang lingkup</option>
              {RUANG_LINGKUP_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select className={selectCls} value={klas} onChange={(e) => setKlas(e.target.value)} aria-label="Filter klasifikasi">
              <option value="">Semua klasifikasi</option>
              {KLASIFIKASI_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => setFormTarget('new')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0052CC] text-white text-xs font-bold hover:bg-[#0747A6]"
            >
              <Plus size={14} /> Tambah Alat
            </button>
          )}
        </div>

        {loadError && <p className="text-xs font-semibold text-red-600">{loadError}</p>}

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-center text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200">
                <th className="py-2 px-2">Klasifikasi</th>
                <th className="py-2 px-2">Nama Alat</th>
                <th className="py-2 px-2">Merek</th>
                <th className="py-2 px-2">Tipe</th>
                <th className="py-2 px-2">No. Seri</th>
                <th className="py-2 px-2">Ruang Lingkup</th>
                <th className="py-2 px-2">Terakhir Kalibrasi</th>
                <th className="py-2 px-2">Status</th>
                {canEdit && <th className="py-2 px-2">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={canEdit ? 9 : 8} className="py-8 text-center text-slate-400">Memuat...</td></tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={canEdit ? 9 : 8} className="py-8 text-center text-slate-400">
                    {items.length === 0 ? 'Belum ada peralatan. Klik "Tambah Alat" untuk mulai.' : 'Tidak ada alat yang cocok dengan filter.'}
                  </td>
                </tr>
              )}
              {filtered.map((i) => {
                const st = STATUS_OPTIONS.find((o) => o.value === i.status)!;
                return (
                  <tr key={i.id} className="border-b border-slate-100 align-middle hover:bg-slate-50/60">
                    <td className="py-2.5 px-2 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${KLASIFIKASI_BADGE[i.klasifikasi]}`}>
                        {labelOf(KLASIFIKASI_OPTIONS, i.klasifikasi)}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-left font-semibold text-slate-900">{i.namaAlat}</td>
                    <td className="py-2.5 px-2 text-center text-slate-700">{i.merk || '-'}</td>
                    <td className="py-2.5 px-2 text-center text-slate-700 whitespace-pre-line">{i.tipe || '-'}</td>
                    <td className="py-2.5 px-2 text-center text-slate-700 whitespace-pre-line">{i.nomorSeri || '-'}</td>
                    <td className="py-2.5 px-2 text-center">
                      <div className="flex flex-wrap justify-center gap-1">
                        {i.ruangLingkup.map((r) => (
                          <span key={r} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                            {labelOf(RUANG_LINGKUP_OPTIONS, r)}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center text-slate-700 whitespace-nowrap">
                      {formatTanggalPanjang(i.tanggalKalibrasi)}
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      {canEdit ? (
                        <select
                          value={i.status}
                          onChange={(e) => void handleStatus(i, e.target.value as LabStatus)}
                          className={`rounded-full border px-2 py-1 text-[11px] font-bold ${st.badge}`}
                          aria-label={`Status ${i.namaAlat}`}
                        >
                          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      ) : (
                        <span className={`inline-block px-2 py-1 rounded-full border text-[11px] font-bold ${st.badge}`}>{st.label}</span>
                      )}
                      {i.status !== 'BAIK' && (
                        <div className="text-[10px] text-slate-400 mt-1">sejak {formatTanggalPanjang(i.statusSejak)}</div>
                      )}
                      {i.status !== 'BAIK' && i.catatan && (
                        <div className="text-[10px] text-slate-500 mt-0.5 mx-auto max-w-[14rem]">{i.catatan}</div>
                      )}
                    </td>
                    {canEdit && (
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        <button type="button" onClick={() => setFormTarget(i)} className="p-1.5 rounded-lg text-slate-500 hover:text-[#0052CC] hover:bg-blue-50" aria-label={`Ubah ${i.namaAlat}`}>
                          <Pencil size={14} />
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(i)} className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50" aria-label={`Hapus ${i.namaAlat}`}>
                          <Trash2 size={14} />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {formTarget && (
        <PeralatanFormModal initial={formTarget === 'new' ? null : formTarget} onSave={handleSave} onClose={() => setFormTarget(null)} />
      )}

      {deleteTarget && (
        <ConfirmDialog title="Hapus Peralatan?" loading={isDeleting} onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)}>
          Peralatan <strong className="text-slate-900">{deleteTarget.namaAlat}</strong>
          {deleteTarget.nomorSeri ? ` (${deleteTarget.nomorSeri})` : ''} beserta riwayat statusnya akan dihapus permanen.
        </ConfirmDialog>
      )}
    </div>
  );
};