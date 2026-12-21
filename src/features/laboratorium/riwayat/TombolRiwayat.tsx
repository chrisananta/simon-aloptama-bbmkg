import React from 'react';
import { Archive, Loader2 } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';

interface Props {
  busy: boolean;
  disabled?: boolean;
  onClick: () => void;
  /** Pesan hasil terakhir (mis. "Tersimpan ke riwayat."). */
  info?: string | null;
}

/** Tombol "Simpan ke riwayat". Hanya tampil untuk Admin Inskal / Super Admin (yang berhak menyimpan). */
export const TombolRiwayat: React.FC<Props> = ({ busy, disabled, onClick, info }) => {
  const { user } = useAuth();
  if (user?.role !== 'ADMIN_INSKAL' && user?.role !== 'SUPER_ADMIN') return null;
  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        title="Simpan PDF dan Word dokumen ini ke Riwayat (per tahun)"
        className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer bg-white text-slate-600 border-slate-300 hover:border-[#0052CC] flex items-center gap-1.5 disabled:opacity-60"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Archive size={16} />}
        {busy ? 'Menyimpan...' : 'Simpan ke riwayat'}
      </button>
      {info && <span role="status" className="self-center text-[11px] font-semibold text-emerald-700">{info}</span>}
    </>
  );
};