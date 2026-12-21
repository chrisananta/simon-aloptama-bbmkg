import { RUANG_LINGKUP_OPTIONS, type LabEquipment, type LabKlasifikasi, type LabRuangLingkup } from '../peralatan/types';

export interface ProgramForm {
  code: string;
  /** Judul dokumen (huruf kapital, sesuai formulir). */
  judul: string;
  klasifikasi: LabKlasifikasi[];
}

export const PROGRAM_FORMS: Record<string, ProgramForm> = {
  'F.6.4.2': { code: 'F.6.4.2', judul: 'PROGRAM KALIBRASI PERALATAN STANDAR PRIMER', klasifikasi: ['PRIMER'] },
  'F.6.4.3': { code: 'F.6.4.3', judul: 'PROGRAM KALIBRASI PERALATAN STANDAR KERJA, TRANSFER, CEK DAN PENDUKUNG', klasifikasi: ['KERJA', 'TRANSFER', 'CEK'] },
};

export interface ProgramData {
  tahun: string;
  tempat: string;
  /** YYYY-MM-DD */
  tanggal: string;
  ruangLingkup: LabRuangLingkup[];
  klasifikasi: LabKlasifikasi[];
  /** Sertakan alat Dalam Perbaikan / Rusak. */
  sertakanNonBaik: boolean;
  manajerTeknis: string;
  petugas: string;
  manajerMutu: string;
}

/** Isian per alat yang diubah manual (selain yang terhitung otomatis). */
export interface ProgramOverride {
  tertelusur?: string;
  rencana?: string;
  ket?: string;
}

export interface ProgramRow {
  no: number;
  namaAlat: string;
  identitas: string;
  parameter: string;
  tertelusur: string;
  rencana: string;
  ket: string;
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export const tanggalPanjang = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${Number(m[3])} ${BULAN[Number(m[2]) - 1]} ${m[1]}` : '';
};

/** Rencana kalibrasi: bulan jatuh tempo (tanggal terakhir + kelipatan interval) bila jatuh pada tahun program, selain itu "-". */
export const hitungRencana = (terakhir: string | null, interval: string, tahun: string): string => {
  const t = terakhir ? /^(\d{4})-(\d{2})/.exec(terakhir) : null;
  const i = /(\d+)\s*(tahun|bulan)/i.exec(interval);
  const y = Number(tahun);
  if (!t || !i || !Number.isFinite(y)) return '-';
  const langkah = Number(i[1]) * (i[2].toLowerCase() === 'tahun' ? 12 : 1);
  if (langkah <= 0) return '-';
  let bulan = Number(t[1]) * 12 + (Number(t[2]) - 1);
  while (Math.floor(bulan / 12) < y) bulan += langkah;
  return Math.floor(bulan / 12) === y ? `${BULAN[bulan % 12]} ${y}` : '-';
};

const sensorOf = (s: string) => /sensor\s*:\s*([\s\S]+)/i.exec(s)?.[1];
const rapikan = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Suhu memakai identitas sensor; lainnya "Display-X Sensor-Y" (sama dengan F.6.4.4). */
const identitas = (s: string, suhu: boolean) =>
  suhu && sensorOf(s) ? rapikan(sensorOf(s)!) : rapikan(s.replace(/(display|sensor)\s*:\s*/gi, (_m, k: string) => `${k[0].toUpperCase()}${k.slice(1).toLowerCase()}-`));

const URUT_KLAS: LabKlasifikasi[] = ['PRIMER', 'KERJA', 'TRANSFER', 'CEK'];
const URUT_RL = RUANG_LINGKUP_OPTIONS.map((o) => o.value);

export const pilihAlat = (items: LabEquipment[], d: ProgramData, form: ProgramForm) =>
  items
    .filter((a) => form.klasifikasi.includes(a.klasifikasi) && d.klasifikasi.includes(a.klasifikasi))
    .filter((a) => a.ruangLingkup.some((r) => d.ruangLingkup.includes(r)))
    .filter((a) => d.sertakanNonBaik || a.status === 'BAIK')
    .sort((a, b) =>
      Math.min(...a.ruangLingkup.map((r) => URUT_RL.indexOf(r))) - Math.min(...b.ruangLingkup.map((r) => URUT_RL.indexOf(r))) ||
      URUT_KLAS.indexOf(a.klasifikasi) - URUT_KLAS.indexOf(b.klasifikasi) ||
      (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));

export const susunBaris = (alat: LabEquipment[], d: ProgramData, ov: Record<string, ProgramOverride>): ProgramRow[] =>
  alat.map((a, i) => {
    const o = ov[a.id] ?? {};
    const suhu = a.ruangLingkup.length === 1 && a.ruangLingkup[0] === 'SUHU';
    return {
      no: i + 1,
      namaAlat: a.namaAlat,
      identitas: [a.merk, rapikan(a.tipe) && identitas(a.tipe, suhu), rapikan(a.nomorSeri) && identitas(a.nomorSeri, suhu)].filter(Boolean).join(' / '),
      parameter: a.ruangLingkup.map((r) => RUANG_LINGKUP_OPTIONS.find((x) => x.value === r)?.label ?? r).join(', '),
      tertelusur: o.tertelusur ?? '',
      rencana: o.rencana ?? hitungRencana(a.tanggalKalibrasi, a.intervalKalibrasi, d.tahun),
      ket: o.ket ?? '',
    };
  });

export const tanggalSurat = (d: ProgramData) => [d.tempat, tanggalPanjang(d.tanggal)].filter(Boolean).join(', ');