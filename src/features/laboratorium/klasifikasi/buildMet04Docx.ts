import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { RUANG_LINGKUP_DOKUMEN, buildMet04Rows, lokasiTanggal, signerLines, type Met04Data } from './met04Types';
import type { LabEquipment } from '../peralatan/types';

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Susun run Word dari teks (baris baru -> <w:br/>) dengan properti run asli template. */
function runsXml(text: string, rPrInner: string): string {
  const rPr = rPrInner ? `<w:rPr>${rPrInner}</w:rPr>` : '';
  return text
    .split(/\r?\n/)
    .map((line, idx) => `${idx > 0 ? `<w:r>${rPr}<w:br/></w:r>` : ''}<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r>`)
    .join('');
}

const rPrOf = (run: string): string => /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(run)?.[1] ?? '';

const RUN_WITH_TEXT = (textPattern: string) =>
  new RegExp(`<w:r(?: [^>]*)?>(?:(?!<\\/w:r>)[\\s\\S])*?<w:t[^>]*>${textPattern}<\\/w:t><\\/w:r>`, 'g');

/** Gabung sel secara vertikal: sel pertama kelompok memuat teks, sel berikutnya dikosongkan. */
function mergeCell(cell: string, isFirst: boolean): string {
  const merged = cell.replace('<w:tcBorders>', `<w:vMerge w:val="${isFirst ? 'restart' : 'continue'}"/><w:tcBorders>`);
  return isFirst ? merged : merged.replace(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g, '');
}

/** Isi template F/IKA.6.4.1/MET/04 dengan data peralatan. Format (kop, tabel, footer) tidak diubah. */
export function buildMet04Docx(template: Uint8Array, data: Met04Data, items: LabEquipment[]): Uint8Array {
  const files = unzipSync(template);
  const docEntry = files['word/document.xml'];
  if (!docEntry) throw new Error('Template MET/04 tidak valid (document.xml tidak ditemukan).');
  let xml = strFromU8(docEntry);

  // 1) Tahun dan ruang lingkup.
  if (!xml.includes('Tahun ......') || !xml.includes('Ruang lingkup:')) {
    throw new Error('Template MET/04 tidak sesuai (teks "Tahun" atau "Ruang lingkup" tidak ditemukan).');
  }
  xml = xml.replace('Tahun ......', () => `Tahun ${escapeXml(data.tahun.trim())}`);
  xml = xml.replace('Ruang lingkup:', () => `Ruang lingkup: ${escapeXml(RUANG_LINGKUP_DOKUMEN[data.ruangLingkup])}`);

  // 2) Tabel peralatan: baris template (1 Primer, 2 Kerja, 3 Transfer, 4 Cek) digandakan sesuai jumlah alat.
  const tables = [...xml.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>/g)];
  const mainTable = tables.find((t) => t[0].includes('Klasifikasi Standar'));
  if (!mainTable) throw new Error('Tabel peralatan pada template tidak ditemukan.');
  const tableXml = mainTable[0];
  const rowMatches = [...tableXml.matchAll(/<w:tr(?: [^>]*)?>[\s\S]*?<\/w:tr>/g)];
  if (rowMatches.length !== 6) throw new Error('Struktur tabel template tidak sesuai (harus 2 baris judul + 4 baris klasifikasi).');
  const prototypes = rowMatches.slice(2).map((m) => m[0]);
  const dataStart = rowMatches[2].index!;
  const lastRow = rowMatches[5];
  const dataEnd = lastRow.index! + lastRow[0].length;

  const blankRun = RUN_WITH_TEXT(' ');
  const rows = buildMet04Rows(items, data.ruangLingkup, data.sertakanNonBaik);
  const newRows = rows
    .map((row, i) => {
      const proto = prototypes[row.no - 1];
      if (row.kosong) return proto;
      const isFirst = rows[i - 1]?.no !== row.no;
      const cells = [...proto.matchAll(/<w:tc>[\s\S]*?<\/w:tc>/g)].map((c) => c[0]);
      if (cells.length !== 8) throw new Error('Struktur baris template tidak sesuai (harus 8 kolom).');
      const fill = (cell: string, text: string) => cell.replace(blankRun, (run) => runsXml(text, rPrOf(run)));
      const filled = [
        mergeCell(cells[0], isFirst),
        mergeCell(cells[1], isFirst),
        fill(cells[2], row.namaAlat),
        fill(cells[3], row.merk),
        fill(cells[4], row.tipe),
        fill(cells[5], row.nomorSeri),
        fill(cells[6], row.tanggalKalibrasi),
        fill(cells[7], row.interval),
      ].join('');
      const first = proto.indexOf('<w:tc>');
      const last = proto.lastIndexOf('</w:tc>') + '</w:tc>'.length;
      return proto.slice(0, first) + filled + proto.slice(last);
    })
    .join('');

  let finalTable = tableXml.slice(0, dataStart) + newRows + tableXml.slice(dataEnd);

  // 3) Catatan di bawah tabel (opsional), sebagai paragraf tepat setelah tabel.
  const catatan = data.catatan.trim();
  if (catatan) {
    finalTable +=
      '<w:p><w:pPr><w:ind w:right="40"/></w:pPr><w:r><w:rPr><w:spacing w:val="0"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr>' +
      `<w:t xml:space="preserve">${escapeXml(catatan)}</w:t></w:r></w:p>`;
  }
  xml = xml.replace(tableXml, () => finalTable);

  // 4) Lokasi dan tanggal, lalu nama + NIP penandatangan (urutan di template: petugas, penanggung jawab, manajer teknis).
  xml = xml.replace('Lokasi, Tgl/Bln/Thn', () => escapeXml(lokasiTanggal(data.lokasi, data.tanggal) || 'Lokasi, Tgl/Bln/Thn'));
  const signers = [data.petugas, data.penanggungJawab, data.manajerTeknis].map(signerLines);
  let idx = 0;
  xml = xml.replace(RUN_WITH_TEXT('\\(\\.{20,}\\)'), (run) => {
    const text = signers[idx++];
    if (!text) return run;
    // Baris pertama (nama) digarisbawahi, baris NIP tidak.
    const rPr = rPrOf(run);
    const [name, ...rest] = text.split('\n');
    const underlined = rPr.includes('<w:rtl') ? rPr.replace('<w:rtl', '<w:u w:val="single"/><w:rtl') : `${rPr}<w:u w:val="single"/>`;
    const nip = rest.length ? `<w:r><w:rPr>${rPr}</w:rPr><w:br/></w:r>${runsXml(rest.join('\n'), rPr)}` : '';
    return runsXml(name, underlined) + nip;
  });

  files['word/document.xml'] = strToU8(xml);
  return zipSync(files);
}