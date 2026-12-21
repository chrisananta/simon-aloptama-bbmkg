import type { LucideIcon } from 'lucide-react';
import {
  CalendarCheck,
  ClipboardCheck,
  FileWarning,
  History,
  Layers,
  ListChecks,
  Tag,
  Thermometer,
  TriangleAlert,
  Wrench,
} from 'lucide-react';

export interface LaboratoriumForm {
  /** Kode formulir sesuai dokumen mutu, juga dipakai sebagai id. */
  code: string;
  /** Nama lengkap formulir. */
  title: string;
  icon: LucideIcon;
  /** Baris tampilan: formulir F.x.x.x di baris 1, F/IKA di baris 2 (diatur di view). */
  group: 'F' | 'IKA';
  /** Ubah ke true saat halaman tujuan formulir ini sudah dibuat. */
  ready: boolean;
  /** Berkas untuk halaman formulir (diisi saat formulir sudah siap). */
  document?: LaboratoriumFormDocument;
  /** Halaman isian khusus (formulir yang diisi admin lalu dicetak sebagai PDF/Word). */
  page?: 'permohonan-perbaikan' | 'daftar-klasifikasi' | 'pengecekan-fungsi' | 'program-kalibrasi';
}

export interface LaboratoriumFormDocument {
  /** Gambar dokumen formulir yang ditampilkan di halaman. */
  preview: string;
  /** Berkas Word yang diunduh saat klik Download. */
  downloadDocx: string;
  /** Nama berkas saat diunduh. */
  downloadName: string;
  /** PDF yang dicetak saat klik Print (isi sama dengan berkas Download). */
  printPdf: string;
}

/**
 * Daftar formulir Rekaman Petugas Pengendali Peralatan.
 * Untuk menambah formulir (mis. F.6.4.3), cukup tambah satu entri di sini.
 */
export const LABORATORIUM_FORMS: LaboratoriumForm[] = [
  { code: 'F.6.4.1', title: 'Formulir Daftar Riwayat Alat', icon: History, group: 'F', ready: false },
  { code: 'F.6.4.2', title: 'Formulir Program Kalibrasi Peralatan Standar Primer', icon: CalendarCheck, group: 'F', ready: true, page: 'program-kalibrasi' },
  { code: 'F.6.4.3', title: 'Formulir Program Kalibrasi Peralatan Standar Kerja, Transfer, Cek dan Pendukung', icon: CalendarCheck, group: 'F', ready: true, page: 'program-kalibrasi' },
  { code: 'F.6.4.4', title: 'Formulir Pengecekan Fungsi dan Fisik Alat', icon: ClipboardCheck, group: 'F', ready: true, page: 'pengecekan-fungsi' },
  { code: 'F.6.4.5', title: 'Formulir Permohonan Perbaikan Alat', icon: Wrench, group: 'F', ready: true, page: 'permohonan-perbaikan' },
  {
    code: 'F.6.4.6',
    title: 'Formulir Label Dalam Perbaikan',
    icon: Tag,
    group: 'F',
    ready: true,
    document: {
      preview: '/dokumen-lab/f-6-4-6/pratinjau.png',
      downloadDocx: '/dokumen-lab/f-6-4-6/label-dalam-perbaikan.docx',
      downloadName: 'F.6.4.6 Label Dalam Perbaikan.docx',
      printPdf: '/dokumen-lab/f-6-4-6/label-dalam-perbaikan.pdf',
    },
  },
  {
    code: 'F.6.4.7',
    title: 'Formulir Label Rusak',
    icon: TriangleAlert,
    group: 'F',
    ready: true,
    document: {
      preview: '/dokumen-lab/f-6-4-7/pratinjau.png',
      downloadDocx: '/dokumen-lab/f-6-4-7/label-rusak.docx',
      downloadName: 'F.6.4.7 Label Rusak.docx',
      printPdf: '/dokumen-lab/f-6-4-7/label-rusak.pdf',
    },
  },
  { code: 'F/IKA.6.4.1/MET/01', title: 'Daftar Peralatan Pendukung', icon: ListChecks, group: 'IKA', ready: false },
  { code: 'F/IKA.6.4.1/MET/02', title: 'Laporan Kejadian, Perbaikan, dan Pemeliharaan Peralatan', icon: FileWarning, group: 'IKA', ready: false },
  { code: 'F/IKA.6.4.1/MET/03', title: 'Formulir Kondisi Media Kalibrasi', icon: Thermometer, group: 'IKA', ready: false },
  { code: 'F/IKA.6.4.1/MET/04', title: 'Formulir Daftar Klasifikasi Peralatan Standar', icon: Layers, group: 'IKA', ready: true, page: 'daftar-klasifikasi' },
];