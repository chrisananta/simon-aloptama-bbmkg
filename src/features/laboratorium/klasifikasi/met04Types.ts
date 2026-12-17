import { formatTanggalPanjang, type LabEquipment, type LabKlasifikasi, type LabRuangLingkup } from '../peralatan/types';

export interface Met04Signer {
  name: string;
  nip: string;
}

export interface Met04Data {
  tahun: string;
  ruangLingkup: LabRuangLingkup;
  lokasi: string;
  /** YYYY-MM-DD */
  tanggal: string;
  petugas: Met04Signer;
  penanggungJawab: Met04Signer;
  manajerTeknis: Met04Signer;
  /** Catatan di bawah tabel (mis. tanda bintang). Kosong = tidak dicetak. */
  catatan: string;
  /** Sertakan alat berstatus Dalam Perbaikan / Rusak. */
  sertakanNonBaik: boolean;
}

/** Nama ruang lingkup di kepala dokumen (mengikuti form resmi). */
export const RUANG_LINGKUP_DOKUMEN: Record<LabRuangLingkup, string> = {
  SUHU: 'Suhu Udara',
  KELEMBAPAN: 'Kelembapan Udara',
  TEKANAN: 'Tekanan Udara',
  ANGIN: 'Aliran (Kecepatan Angin)',
};

export const CATATAN_ANGIN = '*Alat standar kerja ini digunakan juga sebagai standar cek.';

/** Urutan dan nomor klasifikasi pada form: 1 Primer, 2 Kerja, 3 Transfer, 4 Cek. */
export const KLASIFIKASI_FORM: { value: LabKlasifikasi; no: number; label: string }[] = [
  { value: 'PRIMER', no: 1, label: 'Primer' },
  { value: 'KERJA', no: 2, label: 'Kerja' },
  { value: 'TRANSFER', no: 3, label: 'Transfer' },
  { value: 'CEK', no: 4, label: 'Cek' },
];

export interface Met04Row {
  no: number;
  klasifikasi: string;
  namaAlat: string;
  merk: string;
  tipe: string;
  nomorSeri: string;
  tanggalKalibrasi: string;
  interval: string;
  /** true bila baris ini hanya penanda klasifikasi tanpa alat. */
  kosong: boolean;
}

const dash = (s: string) => (s.trim() ? s.trim() : '-');

const STATUS_SUFFIX: Record<string, string> = { DALAM_PERBAIKAN: ' (Dalam Perbaikan)', RUSAK: ' (Rusak)' };

/**
 * Susun baris tabel MET/04 dari daftar peralatan: alat yang ruang lingkupnya cocok,
 * dikelompokkan per klasifikasi, dengan urutan input (createdAt) di dalam tiap kelompok.
 * Klasifikasi tanpa alat tetap muncul sebagai satu baris kosong, seperti pada template.
 */
export function buildMet04Rows(items: LabEquipment[], scope: LabRuangLingkup, sertakanNonBaik: boolean): Met04Row[] {
  const rows: Met04Row[] = [];
  for (const k of KLASIFIKASI_FORM) {
    const group = items
      .filter((i) => i.klasifikasi === k.value && i.ruangLingkup.includes(scope) && (sertakanNonBaik || i.status === 'BAIK'))
      .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
    if (group.length === 0) {
      rows.push({ no: k.no, klasifikasi: k.label, namaAlat: '', merk: '', tipe: '', nomorSeri: '', tanggalKalibrasi: '', interval: '', kosong: true });
      continue;
    }
    for (const i of group) {
      rows.push({
        no: k.no,
        klasifikasi: k.label,
        namaAlat: i.namaAlat + (STATUS_SUFFIX[i.status] ?? ''),
        merk: dash(i.merk),
        tipe: dash(i.tipe),
        nomorSeri: dash(i.nomorSeri),
        tanggalKalibrasi: formatTanggalPanjang(i.tanggalKalibrasi),
        interval: i.intervalKalibrasi,
        kosong: false,
      });
    }
  }
  return rows;
}

/** "Jayapura, 1 November 2026" */
export const lokasiTanggal = (lokasi: string, iso: string): string =>
  [lokasi.trim(), iso ? formatTanggalPanjang(iso) : ''].filter(Boolean).join(', ');

/** Nama + NIP untuk blok tanda tangan; kosong bila nama belum diisi. */
export const signerLines = (s: Met04Signer): string => {
  const name = s.name.trim();
  if (!name) return '';
  const nip = s.nip.trim();
  return nip ? `${name}\nNIP. ${nip}` : name;
};