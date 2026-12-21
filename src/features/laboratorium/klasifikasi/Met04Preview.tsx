import React, { forwardRef } from 'react';
import { RUANG_LINGKUP_DOKUMEN, buildMet04Rows, lokasiTanggal, type Met04Data, type Met04Signer } from './met04Types';
import type { LabEquipment } from '../peralatan/types';

const ASSET = '/dokumen-lab/f-ika-6-4-1-met-04';
const MM = (twips: number) => `${((twips / 1440) * 25.4).toFixed(2)}mm`;
const COLS = [390, 1125, 1335, 1065, 1320, 1545, 1335, 1005];

/** Ditempel juga di kop & footer karena keduanya dipindah keluar dari lembar saat dibuat PDF. */
const FONT: React.CSSProperties = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '10pt', lineHeight: 1.15, color: '#000' };

const th: React.CSSProperties = {
  border: '1px solid #000',
  background: '#cfe2f3',
  fontWeight: 700,
  textAlign: 'center',
  verticalAlign: 'middle',
  padding: '1mm',
};
const td: React.CSSProperties = {
  border: '1px solid #000',
  padding: '1mm 1.2mm',
  verticalAlign: 'middle',
  textAlign: 'center',
  overflowWrap: 'anywhere',
  whiteSpace: 'pre-line',
};

const Signer: React.FC<{ s: Met04Signer }> = ({ s }) => (
  <div style={{ whiteSpace: 'pre-line' }}>
    {s.name.trim() ? (
      <>
        <span style={{ textDecoration: 'underline' }}>{s.name.trim()}</span>
        {s.nip.trim() ? `\nNIP. ${s.nip.trim()}` : ''}
      </>
    ) : (
      '(.................................)'
    )}
  </div>
);

/** Replika dokumen MET/04 untuk pratinjau dan sumber PDF. Lebar kolom mengikuti template resmi. */
export const Met04Preview = forwardRef<HTMLDivElement, { data: Met04Data; items: LabEquipment[] }>(({ data, items }, ref) => {
  const rows = buildMet04Rows(items, data.ruangLingkup, data.sertakanNonBaik);

  return (
    <div
      ref={ref}
      className="bg-white text-black shadow-md border border-slate-300 mx-auto"
      style={{
        width: '210mm',
        minHeight: '297mm',
        padding: '20mm',
        boxSizing: 'border-box',
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: '10pt',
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

      <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '16pt' }}>DAFTAR KLASIFIKASI PERALATAN STANDAR</div>
      <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '13pt', margin: '1mm 0 4mm' }}>Tahun {data.tahun.trim() || '......'}</div>
      <div style={{ fontWeight: 700, fontSize: '12pt', marginBottom: '3mm' }}>Ruang lingkup: {RUANG_LINGKUP_DOKUMEN[data.ruangLingkup]}</div>

      <table style={{ width: 'calc(100% - 2px)', margin: '0 auto', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
        <colgroup>
          {COLS.map((w, i) => (
            <col key={i} style={{ width: MM(w) }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th style={th} rowSpan={2}>No</th>
            <th style={th} rowSpan={2}>Klasifikasi Standar</th>
            <th style={th} colSpan={4}>Identitas Alat</th>
            <th style={th} rowSpan={2}>Tanggal Terakhir Kalibrasi</th>
            <th style={th} rowSpan={2}>Interval Kalibrasi</th>
          </tr>
          <tr>
            {['Nama Alat', 'Merek', 'Tipe', 'Nomor Seri'].map((h) => (
              <th key={h} style={th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ breakInside: 'auto' }}>
              {/* No & Klasifikasi digabung untuk semua alat dalam satu kelompok. */}
              {r.no !== rows[i - 1]?.no && (
                <>
                  <td style={td} rowSpan={rows.filter((x) => x.no === r.no).length}>{r.no}</td>
                  <td style={td} rowSpan={rows.filter((x) => x.no === r.no).length}>{r.klasifikasi}</td>
                </>
              )}
              <td style={td}>{r.namaAlat}</td>
              <td style={td}>{r.merk}</td>
              <td style={td}>{r.tipe}</td>
              <td style={td}>{r.nomorSeri}</td>
              <td style={td}>{r.tanggalKalibrasi}</td>
              <td style={td}>{r.interval}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {data.catatan.trim() && <p style={{ margin: '2mm 0 0', fontSize: '10pt' }}>{data.catatan.trim()}</p>}

      {/* Tanda tangan: Petugas di kiri, Penanggung Jawab di kanan; Manajer Teknis di baris bawah. */}
      <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', marginTop: '8mm', pageBreakInside: 'avoid', fontSize: '11pt', textAlign: 'center' }}>
        <tbody>
          <tr style={{ verticalAlign: 'top' }}>
            <td style={{ width: '50%', padding: 0 }}>
              <div style={{ height: '1.2em' }} />
              <div>Petugas Pengendali Peralatan</div>
              <div style={{ height: '1.2em' }} />
              <Signer s={data.petugas} />
            </td>
            <td style={{ width: '50%', padding: 0 }}>
              <div style={{ minHeight: '1.2em' }}>{lokasiTanggal(data.lokasi, data.tanggal) || 'Lokasi, Tgl/Bln/Thn'}</div>
              <div>Penanggung Jawab Ruang Lingkup</div>
              <div style={{ height: '1.2em' }} />
              <Signer s={data.penanggungJawab} />
            </td>
          </tr>
          <tr style={{ verticalAlign: 'top' }}>
            <td colSpan={2} style={{ padding: '1.2em 0 0' }}>
              <div>Mengetahui,</div>
              <div>Manajer Teknis</div>
              <div style={{ height: '1.2em' }} />
              <Signer s={data.manajerTeknis} />
            </td>
          </tr>
        </tbody>
      </table>

      <div style={{ flex: 1, minHeight: '10mm' }} />

      {/* Footer: diulang di bawah setiap halaman saat dibuat PDF. */}
      <div className="pdf-footer" style={{ ...FONT, position: 'relative', width: '100%', height: '11mm', overflow: 'hidden', flexShrink: 0 }}>
        <img src={`${ASSET}/footer-tte.png`} alt="" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: 'auto' }} />
        <span style={{ position: 'absolute', left: 0, top: '3.9mm', fontSize: '11pt', lineHeight: 1.15 }}>F/IKA.6.4.1/MET/04</span>
        <span style={{ position: 'absolute', right: 0, top: '3.9mm', fontSize: '11pt', lineHeight: 1.15, whiteSpace: 'nowrap' }}>
          Edisi/Revisi: 2/0
        </span>
      </div>
    </div>
  );
});
Met04Preview.displayName = 'Met04Preview';