import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { parseItalic } from './richText';
import {
  filledRows,
  formatTanggalKejadian,
  formatTanggalSurat,
  type PermohonanPerbaikanData,
} from './types';

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Tambah cetak miring ke properti run asli template pada posisi yang benar menurut skema Word. */
function withItalic(rPrInner: string): string {
  const clean = rPrInner.replace(/<w:i(?: [^>]*)?\/>|<w:iCs(?: [^>]*)?\/>/g, '');
  const italic = '<w:i w:val="1"/><w:iCs w:val="1"/>';
  const after = /<w:(?:caps|smallCaps|strike|dstrike|outline|shadow|emboss|imprint|noProof|snapToGrid|vanish|webHidden|color|spacing|w|kern|position|sz|szCs|highlight|u|effect|bdr|shd|fitText|vertAlign|rtl|cs|em|lang)[ />]/;
  const m = after.exec(clean);
  return m ? clean.slice(0, m.index) + italic + clean.slice(m.index) : clean + italic;
}

/** Susun run Word dari teks (mendukung *miring* dan baris baru). Font dan properti lain sama persis dengan run asli di template. */
function runsXml(text: string, rPrInner: string): string {
  const lines = text.split(/\r?\n/);
  return lines
    .map((line, idx) => {
      const runs = parseItalic(line)
        .filter((seg) => seg.text !== '')
        .map((seg) => {
          const props = seg.italic ? withItalic(rPrInner) : rPrInner;
          const rPr = props ? `<w:rPr>${props}</w:rPr>` : '';
          return `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(seg.text)}</w:t></w:r>`;
        })
        .join('');
      const br = idx > 0 ? `<w:r>${rPrInner ? `<w:rPr>${rPrInner}</w:rPr>` : ''}<w:br/></w:r>` : '';
      return br + runs;
    })
    .join('');
}

/** Ambil isi <w:rPr> dari sebuah run template. */
const rPrOf = (run: string): string => /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(run)?.[1] ?? '';

const RUN_WITH_TEXT = (textPattern: string) =>
  new RegExp(`<w:r(?: [^>]*)?>(?:(?!<\\/w:r>)[\\s\\S])*?<w:t[^>]*>${textPattern}<\\/w:t><\\/w:r>`, 'g');

/** Ganti isian pada template F.6.4.5 dan kembalikan berkas .docx baru. Format (kop, tabel, footer) tidak diubah. */
export function buildPermohonanDocx(template: Uint8Array, data: PermohonanPerbaikanData): Uint8Array {
  const files = unzipSync(template);
  const docEntry = files['word/document.xml'];
  if (!docEntry) throw new Error('Template F.6.4.5 tidak valid (document.xml tidak ditemukan).');
  let xml = strFromU8(docEntry);

  // 1) Nama Alat, Tipe, Merk: tiga baris titik-titik, berurutan.
  const identitas = [data.namaAlat, data.tipe, data.merk];
  let idIndex = 0;
  xml = xml.replace(RUN_WITH_TEXT('\\.{60,}'), (run) => runsXml(identitas[idIndex++] ?? '', rPrOf(run)));

  // 2) Tabel kejadian: baris contoh dibuat ulang sesuai jumlah isian.
  const tables = [...xml.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>/g)];
  const kejadianTable = tables.find((t) => t[0].includes('Kejadian'));
  if (!kejadianTable) throw new Error('Tabel kejadian pada template tidak ditemukan.');
  const tableXml = kejadianTable[0];
  const rowMatches = [...tableXml.matchAll(/<w:tr(?: [^>]*)?>[\s\S]*?<\/w:tr>/g)];
  if (rowMatches.length < 2) throw new Error('Baris isian pada template tidak ditemukan.');
  const prototype = rowMatches[1][0];
  const dataRowsStart = rowMatches[1].index!;
  const lastRow = rowMatches[rowMatches.length - 1];
  const dataRowsEnd = lastRow.index! + lastRow[0].length;

  const rows = filledRows(data.rows);
  const newRows = rows
    .map((row, i) => {
      const cells = [...prototype.matchAll(/<w:tc>[\s\S]*?<\/w:tc>/g)].map((c) => c[0]);
      if (cells.length !== 5) throw new Error('Struktur baris template tidak sesuai (harus 5 kolom).');
      const blankRun = RUN_WITH_TEXT(' ');
      const nomor = cells[0].replace(/(<w:t[^>]*>)1(<\/w:t>)/, `$1${i + 1}$2`);
      const fill = (cell: string, text: string) => cell.replace(blankRun, (run) => runsXml(text, rPrOf(run)));
      const tanggal = fill(cells[1], formatTanggalKejadian(row.tanggal));
      const kejadian = fill(cells[2], row.kejadian.trim());
      const tindakan = fill(cells[3], row.tindakan.trim());
      const keterangan = fill(cells[4], row.keterangan.trim());
      const cellsJoined = [nomor, tanggal, kejadian, tindakan, keterangan].join('');
      const firstCellStart = prototype.indexOf('<w:tc>');
      const lastCellEnd = prototype.lastIndexOf('</w:tc>') + '</w:tc>'.length;
      return prototype.slice(0, firstCellStart) + cellsJoined + prototype.slice(lastCellEnd);
    })
    .join('');
  const newTable = tableXml.slice(0, dataRowsStart) + newRows + tableXml.slice(dataRowsEnd);
  xml = xml.replace(tableXml, () => newTable);

  // 3) Lokasi dan tanggal surat, serta nama penandatangan.
  const lokasiTanggal = [data.lokasi.trim(), formatTanggalSurat(data.tanggalSurat)].filter(Boolean).join(', ');
  xml = xml.replace('Lokasi, Tgl/Bln/Thn', () => escapeXml(lokasiTanggal));
  const penandatangan = [data.manajerTeknis, data.petugas];
  let ttdIndex = 0;
  xml = xml.replace(/\(\.{20,}\)/g, () => `(${escapeXml((penandatangan[ttdIndex++] ?? '').trim())})`);

  files['word/document.xml'] = strToU8(xml);
  return zipSync(files);
}