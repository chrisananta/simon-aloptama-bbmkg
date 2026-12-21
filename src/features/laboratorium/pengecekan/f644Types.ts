import { RUANG_LINGKUP_OPTIONS, type LabEquipment, type LabKlasifikasi, type LabRuangLingkup } from '../peralatan/types';

export interface F644Data {
  ruangLingkup: LabRuangLingkup;
  klasifikasi: LabKlasifikasi[];
  tempat: string;
  /** YYYY-MM-DD */
  tanggal: string;
  lokasi: string;
  manajerTeknis: string;
  petugas: string;
  /** Alat berstatus Baik langsung diisi hasil baik (bisa diubah per alat). */
  isiOtomatis: boolean;
  /** Hasil yang diubah manual, per id alat. */
  hasil: Record<string, Partial<F644Hasil>>;
}

/** true = Ya/Berfungsi, false = Tidak, null = dikosongkan untuk diisi tangan. */
export interface F644Hasil {
  fisik: (boolean | null)[];
  fungsi: (boolean | null)[];
  /** Keterangan per item; hanya tercetak bila item dijawab Tidak. */
  fisikKet: string[];
  fungsiKet: string[];
  /** 0 layak, 1 layak dengan catatan, 2 tidak layak. */
  kesimpulan: number | null;
  catatan: string;
  lokasi: string;
}

export const KESIMPULAN = ['Layak digunakan', 'Layak digunakan dengan catatan', 'Tidak layak digunakan'];

export const hasilAlat = (d: F644Data, a: LabEquipment): F644Hasil => {
  const baik = d.isiOtomatis && a.status === 'BAIK';
  const diubah = d.hasil[a.id] ?? {};
  return {
    fisik: Array(6).fill(baik ? true : null),
    fungsi: Array(5).fill(baik ? true : null),
    fisikKet: Array(6).fill(''),
    fungsiKet: Array(5).fill(''),
    kesimpulan: baik ? 0 : null,
    catatan: baik ? '-' : '',
    ...diubah,
    lokasi: diubah.lokasi?.trim() ? diubah.lokasi : a.lokasi?.trim() || d.lokasi,
  };
};

/** Keterangan item yang tercetak: hanya bila jawabannya Tidak. */
export const ketItem = (h: F644Hasil, key: 'fisik' | 'fungsi', n: number) =>
  h[key][n] === false ? (h[`${key}Ket`][n] ?? '').trim() : '';

const rapikan = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Suhu memakai identitas sensor saja; lainnya "Display-X Sensor-Y", mengikuti contoh formulir. */
const identitas = (s: string, scope: LabRuangLingkup) => {
  const sensor = /sensor\s*:\s*([\s\S]+)/i.exec(s)?.[1];
  if (scope === 'SUHU' && sensor) return rapikan(sensor);
  return rapikan(s.replace(/(display|sensor)\s*:\s*/gi, (_m, k: string) => `${k[0].toUpperCase()}${k.slice(1).toLowerCase()}-`));
};

export const alatInfo = (a: LabEquipment, scope: LabRuangLingkup) => [
  ['Nama Alat', a.namaAlat],
  ['Merk/Tipe', [a.merk, identitas(a.tipe, scope)].filter(Boolean).join(' / ')],
  ['Serial Number', identitas(a.nomorSeri, scope)],
] as const;

export const defaultLokasi = (r: LabRuangLingkup) =>
  `Ruang Kalibrasi ${RUANG_LINGKUP_OPTIONS.find((o) => o.value === r)?.label ?? ''}`;

export const tanggalSurat = (d: F644Data) => {
  const [y, m, day] = d.tanggal.split('-');
  return `${d.tempat}, ${y ? `${Number(day)}/${Number(m)}/${y}` : ''}`;
};

const URUTAN: LabKlasifikasi[] = ['PRIMER', 'KERJA', 'TRANSFER', 'CEK'];

/** Alat sesuai ruang lingkup dan klasifikasi, diurutkan per klasifikasi lalu urutan input. */
export const pilihAlat = (items: LabEquipment[], d: F644Data) =>
  items
    .filter((a) => a.ruangLingkup.includes(d.ruangLingkup) && d.klasifikasi.includes(a.klasifikasi))
    .sort((a, b) => URUTAN.indexOf(a.klasifikasi) - URUTAN.indexOf(b.klasifikasi) || (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));