import React, { forwardRef } from 'react';
import { tanggalSurat, type ProgramData, type ProgramForm, type ProgramRow } from './programTypes';

const ASSET = '/dokumen-lab/f-ika-6-4-1-met-04';
/** Ditempel juga di kop & footer karena keduanya dipindah keluar dari lembar saat dibuat PDF. */
const FONT: React.CSSProperties = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '10pt', lineHeight: 1.15, color: '#000' };
const KOP_TD: React.CSSProperties = { border: '1px solid #000', padding: '1px 4px', textAlign: 'center', verticalAlign: 'middle' };
const TABLE: React.CSSProperties = { width: 'calc(100% - 2px)', margin: '0 auto', borderCollapse: 'collapse', tableLayout: 'fixed' };
const td: React.CSSProperties = { border: '1px solid #000', padding: '2mm 1.5mm', textAlign: 'center', verticalAlign: 'middle', overflowWrap: 'anywhere' };
/** Garis dipasang sebagai border kanan/bawah sel (bukan collapse) agar garis bawah baris terakhir tidak terpotong di batas halaman. */
const TABLE_DATA: React.CSSProperties = { ...TABLE, borderCollapse: 'separate', borderSpacing: 0, borderTop: '1px solid #000', borderLeft: '1px solid #000' };
const tdData: React.CSSProperties = { ...td, border: 'none', borderRight: '1px solid #000', borderBottom: '1px solid #000' };
const LEBAR = ['5%', '20%', '27%', '13%', '14%', '13%', '8%'];
const HEAD = ['No', 'Nama Alat', 'Merek / Tipe / No.', 'Parameter', 'Tertelusur ke', 'Rencana Kalibrasi', 'Ket'];

/** Spasi tanda tangan dibuat dari elemen berukuran tetap (bukan margin) agar tinggi blok terhitung benar saat dipecah halaman. */
const Nama = ({ n }: { n: string }) => (
  <>
    <div style={{ height: '14mm' }} />
    <div>({n.trim() || '....................................'})</div>
  </>
);

export const ProgramPreview = forwardRef<HTMLDivElement, { form: ProgramForm; data: ProgramData; rows: ProgramRow[] }>(({ form, data, rows }, ref) => (
  <div ref={ref} style={{ ...FONT, width: '297mm', minHeight: '210mm', boxSizing: 'border-box', padding: '20mm', background: '#fff', margin: '0 auto' }}>
    <table className="pdf-kop" style={{ ...FONT, ...TABLE, border: '1px solid #000', marginBottom: '4mm' }}>
      <tbody>
        <tr>
          <td style={{ ...KOP_TD, width: '24mm' }}>
            <img src={`${ASSET}/logo-bmkg.png`} alt="BMKG" style={{ width: '19mm', height: '19mm', display: 'inline-block' }} />
          </td>
          <td style={{ ...KOP_TD, fontWeight: 700 }}>
            <div style={{ fontSize: '13pt' }}>BADAN METEOROLOGI, KLIMATOLOGI, DAN GEOFISIKA</div>
            <div style={{ fontSize: '9pt', marginTop: 4 }}>BALAI BESAR METEOROLOGI, KLIMATOLOGI, DAN GEOFISIKA WILAYAH V</div>
            <div style={{ fontSize: '9pt', marginTop: 4 }}>LABORATORIUM KALIBRASI BALAI BESAR MKG WILAYAH V</div>
          </td>
        </tr>
      </tbody>
    </table>

    <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '12pt', margin: '4mm 0 1mm' }}>{form.judul}</div>
    <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '11pt', marginBottom: '5mm' }}>TAHUN : {data.tahun}</div>

    <table style={TABLE_DATA}>
      <colgroup>{LEBAR.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
      <thead>
        <tr>{HEAD.map((h) => <th key={h} style={tdData}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {(rows.length ? rows : [null]).map((r, i) => (
          <tr key={i}>
            {(r ? [r.no, r.namaAlat, r.identitas, r.parameter, r.tertelusur, r.rencana, r.ket] : ['', '', '', '', '', '', '']).map((v, c) => (
              <td key={c} style={{ ...tdData, padding: '3.6mm 1.5mm' }}>{v}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>

    {/* Satu baris tabel: mesin PDF tidak memecah baris, jadi blok tanda tangan tidak terbelah antarhalaman. */}
    <table style={{ ...TABLE, marginTop: '6mm' }}>
      <tbody>
        <tr>
          {/* Padding bawah = ruang cadangan footer: isi halaman terakhir tidak boleh masuk ke zona itu (akan terpotong). */}
          <td style={{ padding: '0 0 15mm' }}>
      <div style={{ textAlign: 'center' }}>
      <div style={{ display: 'flex' }}>
        <div style={{ flex: 1 }}>
          <div>&nbsp;</div>
          <div>MANAJER TEKNIS</div>
          <Nama n={data.manajerTeknis} />
        </div>
        <div style={{ flex: 1 }}>
          <div>{tanggalSurat(data)}</div>
          <div>PETUGAS PENGENDALI PERALATAN</div>
          <Nama n={data.petugas} />
        </div>
      </div>
      <div style={{ width: '50%', margin: '0 auto', paddingTop: '6mm' }}>
        <div>MENGETAHUI</div>
        <div>MANAJER MUTU</div>
        <Nama n={data.manajerMutu} />
      </div>
    </div>
          </td>
        </tr>
      </tbody>
    </table>

    <div className="pdf-footer" style={{ ...FONT, position: 'relative', width: '100%', height: '11mm', overflow: 'hidden', marginTop: '6mm' }}>
      <img src={`${ASSET}/footer-tte.png`} alt="" style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: 0, width: '170mm', height: 'auto' }} />
      <span style={{ position: 'absolute', left: 0, top: '3.9mm', fontSize: '9pt' }}>{form.code}</span>
      <span style={{ position: 'absolute', right: 0, top: '3.9mm', fontSize: '9pt' }}>Edisi/Revisi: 2/0</span>
    </div>
  </div>
));
ProgramPreview.displayName = 'ProgramPreview';