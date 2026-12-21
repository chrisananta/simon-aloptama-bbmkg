import React, { forwardRef } from 'react';
import { parseItalic } from './richText';
import {
  emptyRow,
  filledRows,
  formatTanggalKejadian,
  formatTanggalSurat,
  type PermohonanPerbaikanData,
} from './types';

const ASSET = '/dokumen-lab/f-6-4-5';
const MM = (twips: number) => `${((twips / 1440) * 25.4).toFixed(2)}mm`;

const Rich: React.FC<{ text: string }> = ({ text }) => (
  <>
    {parseItalic(text).map((seg, i) => (seg.italic ? <em key={i}>{seg.text}</em> : <span key={i}>{seg.text}</span>))}
  </>
);

/** Ditempel juga di kop & footer karena keduanya dipindah keluar dari lembar saat dibuat PDF. */
const FONT: React.CSSProperties = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '11pt', lineHeight: 1.15, color: '#000' };

const DOTS = '.............................................................';

const cell: React.CSSProperties = { border: '1px solid #000', padding: '1.5mm 1.8mm', verticalAlign: 'top' };

/**
 * Replika dokumen F.6.4.5 untuk pratinjau dan sumber PDF. Lebar kolom dan perataan mengikuti template resmi.
 */
export const PermohonanPreview = forwardRef<HTMLDivElement, { data: PermohonanPerbaikanData }>(({ data }, ref) => {
  const filled = filledRows(data.rows);
  const rows = filled.length ? filled : [emptyRow()];
  const lokasiTanggal = [data.lokasi.trim(), formatTanggalSurat(data.tanggalSurat)].filter(Boolean).join(', ');

  const identitas: [string, string][] = [
    ['Nama Alat', data.namaAlat],
    ['Tipe', data.tipe],
    ['Merk', data.merk],
  ];

  return (
    <div
      ref={ref}
      id="permohonan-printable"
      className="bg-white text-black shadow-md border border-slate-300 mx-auto"
      style={{
        width: '210mm',
        minHeight: '297mm',
        // Margin sama di keempat sisi, seragam dengan MET/04.
        padding: '20mm',
        boxSizing: 'border-box',
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: '11pt',
        lineHeight: 1.15,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Kop */}
      <table className="pdf-kop" style={{ ...FONT, width: 'calc(100% - 2px)', marginLeft: 'auto', marginRight: 'auto', borderCollapse: 'collapse', border: '1px solid #000', marginBottom: '6mm' }}>
        <tbody>
          <tr>
            <td style={{ width: '24mm', border: '1px solid #000', textAlign: 'center', padding: '1.5mm' }}>
              <img src={`${ASSET}/logo-bmkg.png`} alt="BMKG" style={{ width: '19mm', height: '19mm', display: 'inline-block' }} />
            </td>
            <td style={{ border: '1px solid #000', textAlign: 'center', fontWeight: 700, padding: '1.5mm' }}>
              <div style={{ fontSize: '13pt', marginBottom: '1.5mm' }}>BADAN METEOROLOGI, KLIMATOLOGI, DAN GEOFISIKA</div>
              <div style={{ fontSize: '9pt', marginBottom: '1.5mm' }}>BALAI BESAR METEOROLOGI, KLIMATOLOGI, DAN GEOFISIKA WILAYAH V</div>
              <div style={{ fontSize: '9pt' }}>LABORATORIUM KALIBRASI BALAI BESAR MKG WILAYAH V</div>
            </td>
          </tr>
        </tbody>
      </table>

      <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '14pt', margin: '0 0 6mm' }}>PERMOHONAN PERBAIKAN ALAT</div>

      {identitas.map(([label, value]) => (
        <div key={label} style={{ display: 'flex', marginBottom: '3.5mm' }}>
          <div style={{ width: '33mm', fontWeight: 700 }}>{label}</div>
          <div style={{ width: '10mm', fontWeight: 700 }}>:</div>
          <div style={{ flex: 1 }}>{value.trim() ? <Rich text={value} /> : DOTS}</div>
        </div>
      ))}

      <p style={{ margin: '2mm 0 4mm' }}>Telah mengalami kejadian-kejadian sebagai berikut :</p>

      {/* Tabel kejadian */}
      <table
        style={{
          width: 'calc(100% - 2px)',
          margin: '0 auto',
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
          fontSize: '11pt',
        }}
      >
        <colgroup>
          {[760, 1642, 2511, 2049, 2063].map((w) => (
            <col key={w} style={{ width: MM(w) }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {['No.', 'Tanggal', 'Kejadian', 'Tindakan', 'Keterangan'].map((h) => (
              <th key={h} style={{ ...cell, textAlign: 'center', fontWeight: 700 }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ pageBreakInside: 'avoid' }}>
              <td style={{ ...cell, textAlign: 'left' }}>{filled.length ? i + 1 : ''}</td>
              <td style={{ ...cell, textAlign: 'left', overflowWrap: 'anywhere' }}>{formatTanggalKejadian(r.tanggal).replace(/\//g, '/\u200b')}</td>
              <td style={{ ...cell, textAlign: 'left', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
                <Rich text={r.kejadian.trim()} />
              </td>
              <td style={{ ...cell, textAlign: 'left', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
                <Rich text={r.tindakan.trim()} />
              </td>
              <td style={{ ...cell, textAlign: 'left', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
                <Rich text={r.keterangan.trim()} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p style={{ margin: '6mm 0 8mm' }}>Mohon kiranya alat tersebut diadakan perbaikan.</p>

      {/* Tanda tangan: judul, ruang ttd, dan nama berada pada baris tabel yang sama agar kedua nama selalu sejajar. */}
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
          textAlign: 'center',
          verticalAlign: 'top',
          pageBreakInside: 'avoid',
        }}
      >
        <colgroup>
          {[3282, 2712, 3032].map((w) => (
            <col key={w} style={{ width: `${(w / 9026) * 100}%` }} />
          ))}
        </colgroup>
        <tbody>
          <tr>
            <td style={{ padding: 0 }} />
            <td />
            <td style={{ padding: '0 0 2mm' }}>{lokasiTanggal || 'Lokasi, Tgl/Bln/Thn'}</td>
          </tr>
          <tr style={{ verticalAlign: 'top' }}>
            <td style={{ padding: 0 }}>
              <div>Mengetahui,</div>
              <div>Manajer Teknis,</div>
            </td>
            <td />
            <td style={{ padding: 0 }}>
              <div>Petugas Pengendali</div>
              <div>Peralatan,</div>
            </td>
          </tr>
          <tr>
            <td colSpan={3} style={{ height: '18mm', padding: 0 }} />
          </tr>
          <tr style={{ verticalAlign: 'top' }}>
            <td style={{ padding: 0 }}>({data.manajerTeknis.trim() || '.......................................'})</td>
            <td />
            <td style={{ padding: 0 }}>({data.petugas.trim() || '.....................................'})</td>
          </tr>
        </tbody>
      </table>

      <div style={{ flex: 1, minHeight: '10mm' }} />

      {/* Footer: gambar garis + keterangan TTE berada di belakang teks kode dan edisi, seperti di template. Pada PDF dipindah ke bawah setiap halaman. */}
      <div className="pdf-footer" style={{ ...FONT, position: 'relative', width: '100%', height: '11mm', overflow: 'hidden', flexShrink: 0 }}>
        <img
          src={`${ASSET}/footer-tte.png`}
          alt=""
          style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: 'auto' }}
        />
        <span style={{ position: 'absolute', left: 0, top: '3.9mm', fontSize: '11pt', lineHeight: 1.15 }}>F.6.4.5</span>
        <span style={{ position: 'absolute', right: 0, top: '3.9mm', fontSize: '11pt', lineHeight: 1.15, whiteSpace: 'nowrap' }}>
          Edisi/Revisi: 2/0
        </span>
      </div>
    </div>
  );
});
PermohonanPreview.displayName = 'PermohonanPreview';