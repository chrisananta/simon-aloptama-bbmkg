export type EquipmentStatus = 'NORMAL' | 'GANGGUAN' | 'MATI';
export type CalibrationStatus = 'VALID' | 'SEGERA_DIKALIBRASI' | 'KADALUWARSA' | 'TIDAK_DIKALIBRASI';

export type EquipmentCategory = 
  | 'AWOS' 
  | 'AWS' 
  | 'ARG' 
  | 'Radar Cuaca' 
  | 'Lightning Detector' 
  | 'Seismometer' 
  | 'Accelerograph' 
  | 'WRS NG'
  | 'Sirene'
  | string;

export interface AloptamaDevice {
  devicesId: string;      
  site: string;            
  category: EquipmentCategory;
  merk?: string;           
  uptStation: string;
  locationName: string;
  latitude: number;
  longitude: number;
  picKalibrasi?: string; 
  conditionStatus: EquipmentStatus;
  calibrationStatus: CalibrationStatus;
  /** null = alat memang tidak dikalibrasi (mis. sirene). */
  lastCalibrated: string | null;
  lastReportedDate?: string;
  calibrationValidUntil: string | null;
  timkalibrasi: string;    
  downtimeDuration?: string;
  issueDescription?: string;
  slaScore?: number;
  olaScore?: number;
  /** Bulan pertama alat dihitung di rekap ("YYYY-MM"). null/kosong = sejak awal. */
  aktifSejak?: string | null;
  /** Bulan terakhir alat dihitung ("YYYY-MM"). null/kosong = masih beroperasi. */
  aktifSampai?: string | null;
  /** true = alat hanya dikalibrasi (tidak dipantau harian): tidak ikut SLA/OLA, dashboard, peta. */
  calibrationOnly?: boolean;
}
export interface UPTStation {
  id: string;
  stationid: string;       
  name: string;
  regionGroup: string;
  location: string;
  latitude: number;
  longitude: number;
}
export interface FilterState {
  searchQuery: string;
  selectedUpt: string;
  selectedCategory: string;
  selectedConditionStatus: string;
  selectedCalibrationStatus: string;
  month: string;
  year: string;
}
export type ActiveNavMenu = 'dashboard' | 'sla-ola' | 'kalibrasi' | 'sertifikat' | 'admin-master' | 'audit-log' | 'genset' | 'perbaikan' | 'laboratorium' | 'panduan';

export type LogAction = 'TAMBAH' | 'EDIT' | 'HAPUS' | 'SIMPAN_SLA_OLA' | 'SIMPAN_KALIBRASI' | 'SYNC_SERVER' | 'RESET_DATA' | 'EXPORT_DATA' | 'LOGIN' | 'LOGOUT' | 'REFRESH_TOKEN' | 'LOGIN_GAGAL';
export type LogTable = 'master_stasiun' | 'master_alat' | 'master_sla_ola' | 'master_petugas' | 'master_akun' | 'kalibrasi' | 'sistem' | 'pengaturan' | 'autentikasi' | 'perbaikan' | 'genset';

export interface ChangeLog {
  id: string;
  timestamp: string;
  table: LogTable;
  action: LogAction;
  recordId: string;
  recordName: string;
  actor: string;
  details: string;
  status?: 'SUCCESS' | 'WARNING' | 'FAILED';
  ipOrSource?: string;
}

export interface CalibrationRecord {
  id: string;
  deviceId: string;
  deviceName: string;
  uptStation: string;
  category: string;
  lastCalibrated: string;
  calibrationValidUntil: string;
  calibrationAgency: string;
  certificateNumber?: string;
  calibrationStatus: CalibrationStatus;
  notes?: string;
  /** Nomor order kalibrasi (mis. "031" atau "033-044"). */
  orderNumber?: string | null;
  /** Nomor surat tugas pelaksanaan kalibrasi. */
  assignmentLetterNumber?: string | null;
  /** Tanggal mulai pelaksanaan (YYYY-MM-DD). */
  startDate?: string | null;
  /** Tanggal selesai pelaksanaan (YYYY-MM-DD) = acuan masa berlaku (sama dengan lastCalibrated). */
  endDate?: string | null;
  createdAt: string;
}
export interface GensetChecklist {
  bahanBakar: Record<string, 'Baik' | 'Buruk'>;
  pelumasan: Record<string, 'Baik' | 'Buruk'>;
  pendinginan: Record<string, 'Baik' | 'Buruk'>;
  baterai: Record<string, 'Baik' | 'Buruk'>;
  pemanasan: Record<string, 'Baik' | 'Buruk'>;
  ats: Record<string, 'Baik' | 'Buruk'>;
}

export interface GensetRecord {
  id: string;
  tanggal: string;
  jam: string;
  gedung: 'Operasional' | 'Administrasi' | string;
  petugasList: string[];
  petugas: string;
  checklistData?: GensetChecklist;
  kesimpulan: string;
  catatan?: string;
}

export interface PerbaikanRecord {
  id: string;
  formType: 'FORM_1_1' | 'FORM_1_2';
  jenisLaporan: string[];
  namaAlat: string;
  merk: string;
  typeSn: string;
  lokasiAlat: string;
  jenisPeralatan: string;
  kategoriPeralatan?: string;
  akarPenyebab: string;
  analisisKerusakan?: string;
  rekomendasi: string;
  kondisiAlat: 'LAYAK_NORMAL' | 'LAYAK_SEBAGIAN' | 'LAYAK_MODIFIKASI' | 'TIDAK_LAYAK' | 'OTHER';
  kondisiOtherDetail?: string;
  persentaseFungsi: number;
  tanggal: string;
  teknisiList: string[];
  fotoLampiran?: string[]; // Array Base64 Foto
}

/** Nilai SLA/OLA bulanan satu alat (hasil resolusi di backend: rata-rata isian harian pada bulan itu). */
export interface MonthlyDeviceScore {
  sla: number;
  ola: number;
  jumlahLog: number;
}

/** deviceId -> nomor bulan ("1".."12") -> nilai bulanan. Bulan tanpa log tidak ada di map. */
export type YearlyScoreMap = Record<string, Record<string, MonthlyDeviceScore>>;

/** Nilai SLA/OLA satu alat untuk rentang tanggal (rata-rata isian harian UPT pada rentang itu). */
export interface RangeDeviceScore {
  sla: number;
  ola: number;
  /** Jumlah hari yang punya isian di dalam rentang. */
  jumlahLog: number;
}

/** deviceId -> nilai rentang. Alat tanpa isian di rentang itu tidak ada di map. */
export type RangeScoreMap = Record<string, RangeDeviceScore>;