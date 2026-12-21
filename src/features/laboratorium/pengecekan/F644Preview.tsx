import React, { forwardRef } from 'react';
import type { LabEquipment } from '../peralatan/types';
import { KESIMPULAN, alatInfo, hasilAlat, ketItem, tanggalSurat, type F644Data } from './f644Types';

const ASSET = '/dokumen-lab/f-ika-6-4-1-met-04';
/** Ditempel juga di kop & footer karena keduanya dipindah keluar dari lembar saat dibuat PDF. */
const FONT: React.CSSProperties = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '10pt', lineHeight: 1.15, color: '#000' };
const TABLE: React.CSSProperties = { width: 'calc(100% - 2px)', margin: '0 auto', borderCollapse: 'collapse' };
const td: React.CSSProperties = { border: '1px solid #000', padding: '1px 4px', textAlign: 'center', verticalAlign: 'middle' };
const head: React.CSSProperties = { fontWeight: 700, margin: '2.5mm 0 1mm' };

export const FISIK = ['Kondisi fisik alat baik', 'Tidak terdapat kerusakan pada casing', 'Display/indikator berfungsi', 'Tombol/keyboard berfungsi', 'Kable/konektor dalam kondisi baik', 'Label identifikasi dan status kalibrasi terbaca'];
export const FUNGSI = [
  ['Alat dapat dinyalakan', 'Berfungsi', 'Tidak', 'Menyala normal'],
  ['Self-test (jika ada)', 'Lulus', 'Gagal', 'Tidak ada error'],
  ['Respon terhadap pengoperasian', 'Normal', 'Tidak', 'Sesuai manual'],
  ['Pembacaan stabil', 'Ya', 'Tidak', 'Stabil'],
  ['Aksesori/sensor berfungsi', 'Ya', 'Tidak', 'Berfungsi normal'],
];

export const F644Preview = forwardRef<HTMLDivElement, { data: F644Data; alat: LabEquipment[]; /** true saat dicetak: tanpa jarak pemisah antarformulir. */ cetak?: boolean }>(({ data, alat, cetak }, ref) => (
  <div ref={ref} style={{ ...FONT, width: '210mm', minHeight: '297mm', boxSizing: 'border-box', padding: '20mm', background: '#fff', margin: '0 auto' }}>
    <table className="pdf-kop" style={{ ...FONT, ...TABLE, marginBottom: '4mm' }}>
      <tbody>
        <tr>
          <td style={{ ...td, width: '24mm' }}>
            <img src={`${ASSET}/logo-bmkg.png`} alt="BMKG" style={{ width: '19mm', height: '19mm', display: 'inline-block' }} />
          </td>
          <td style={{ ...td, fontWeight: 700 }}>
            <div style={{ fontSize: '13pt' }}>BADAN METEOROLOGI, KLIMATOLOGI, DAN GEOFISIKA</div>
            <div style={{ fontSize: '9pt', marginTop: 4 }}>BALAI BESAR METEOROLOGI, KLIMATOLOGI, DAN GEOFISIKA WILAYAH V</div>
            <div style={{ fontSize: '9pt', marginTop: 4 }}>LABORATORIUM KALIBRASI BALAI BESAR MKG WILAYAH V</div>
          </td>
        </tr>
      </tbody>
    </table>

    {alat.map((a, i) => {
      const h = hasilAlat(data, a);
      return (
      <div key={a.id} className={i ? 'f644-baru' : undefined} style={i && !cetak ? { marginTop: '12mm' } : undefined}>
        <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '15pt', marginBottom: '6mm' }}>Pengecekan Fungsi dan Fisik Alat</div>
        {[...alatInfo(a, data.ruangLingkup), ['Lokasi', h.lokasi] as const].map(([label, value]) => (
          <div key={label} style={{ display: 'flex' }}>
            <span style={{ width: '33mm' }}>{label}</span>
            <span>: {value}</span>
          </div>
        ))}

        <div style={head}>A. Pemeriksaan Fisik</div>
        <table style={TABLE}>
          <tbody style={{ fontWeight: 700 }}>
            <tr>
              <td style={{ ...td, width: '8%' }} rowSpan={2}>No</td>
              <td style={{ ...td, width: '44%' }} rowSpan={2}>Bagian yang Diperiksa</td>
              <td style={td} colSpan={2}>Kondisi</td>
              <td style={{ ...td, width: '25%' }} rowSpan={2}>Keterangan</td>
            </tr>
            <tr>
              <td style={td}>Ya</td>
              <td style={td}>Tidak</td>
            </tr>
            {FISIK.map((f, n) => (
              <tr key={f} style={{ fontWeight: 400 }}>
                <td style={td}>{n + 1}</td>
                <td style={td}>{f}</td>
                <td style={td}>{h.fisik[n] === true ? '☑' : '☐'}</td>
                <td style={td}>{h.fisik[n] === false ? '☑' : '☐'}</td>
                <td style={td}>{ketItem(h, 'fisik', n)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={head}>B. Pemeriksaan Fungsi</div>
        <table style={TABLE}>
          <tbody>
            <tr style={{ fontWeight: 700 }}>
              {['No', 'Item yang Diperiksa', 'Hasil', 'Kriteria', 'Keterangan'].map((h) => <td key={h} style={td}>{h}</td>)}
            </tr>
            {FUNGSI.map(([item, ya, tidak, kriteria], n) => (
              <tr key={item}>
                <td style={td}>{n + 1}</td>
                <td style={td}>{item}</td>
                <td style={td}>
                  <span style={{ textDecoration: h.fungsi[n] === false ? 'line-through' : 'none' }}>{ya}</span>/
                  <span style={{ textDecoration: h.fungsi[n] === true ? 'line-through' : 'none' }}>{tidak}</span> *
                </td>
                <td style={td}>{kriteria}</td>
                <td style={td}>{ketItem(h, 'fungsi', n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ fontSize: '8pt', marginTop: '1mm' }}>* : Coret yang tidak sesuai</div>

        <div style={head}>C. Kesimpulan</div>
        {KESIMPULAN.map((k, n) => (
          <div key={k} style={{ fontWeight: 700, paddingLeft: '10mm' }}>{h.kesimpulan === n ? '☑' : '☐'}&nbsp; {k}</div>
        ))}
        <div style={{ ...head, marginBottom: '2mm' }}>Catatan/Tindakan yang diperlukan:</div>
        <div>{h.catatan.trim() || '.'.repeat(81)}</div>

        <div style={{ display: 'flex', textAlign: 'center', marginTop: '3mm', breakInside: 'avoid' }}>
          {[
            ['\u00a0', 'Diperiksa oleh:', 'Manajer Teknis', data.manajerTeknis],
            [tanggalSurat(data), 'Dibuat oleh:', 'Petugas Pengendali Peralatan', data.petugas],
          ].map(([atas, oleh, jabatan, nama]) => (
            <div key={jabatan} style={{ flex: 1 }}>
              <div>{atas}</div>
              <div>{oleh}</div>
              <div>{jabatan}</div>
              <div style={{ marginTop: '12mm' }}>({nama.trim() || '....................................'})</div>
            </div>
          ))}
        </div>
      </div>
      );
    })}

    <div className="pdf-footer" style={{ ...FONT, position: 'relative', width: '100%', height: '11mm', overflow: 'hidden', marginTop: '4mm' }}>
      <img src={`${ASSET}/footer-tte.png`} alt="" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: 'auto' }} />
      <span style={{ position: 'absolute', left: 0, top: '3.9mm', fontSize: '9pt' }}>F.6.4.4</span>
      <span style={{ position: 'absolute', right: 0, top: '3.9mm', fontSize: '9pt' }}>Edisi/Revisi: 2/0</span>
    </div>
  </div>
));
F644Preview.displayName = 'F644Preview';