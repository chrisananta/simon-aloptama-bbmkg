import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import type { LabEquipment } from '../peralatan/types';
import { alatInfo, hasilAlat, ketItem, tanggalSurat, type F644Data } from './f644Types';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const text = (s: string) => `<w:t xml:space="preserve">${esc(s)}</w:t>`;

const kotak = (on: boolean) => on ? '\u2611' : '\u2610';

/** Ganti isi sel dengan satu kotak centang di tengah. */
const selKotak = (cell: string, on: boolean) =>
  `${cell.slice(0, cell.search(/<w:p[ >]/))}<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Segoe UI Symbol" w:hAnsi="Segoe UI Symbol" w:cs="Segoe UI Symbol" w:eastAsia="Segoe UI Symbol"/></w:rPr><w:t>${kotak(on)}</w:t></w:r></w:p></w:tc>`;

/** Isi sel dengan teks keterangan (kosong = sel dibiarkan). */
const selTeks = (cell: string, teks: string) =>
  !teks ? cell : `${cell.slice(0, cell.search(/<w:p[ >]/))}<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="16"/><w:szCs w:val="16"/></w:rPr>${text(teks)}</w:r></w:p></w:tc>`;

/** Isi sel tertentu pada tiap baris tabel. */
const isiSel = (table: string, fill: (cell: string, row: number, col: number) => string) => {
  let r = -1;
  return table.replace(/<w:tr[ >][\s\S]*?<\/w:tr>/g, (tr) => {
    r++;
    let c = -1;
    return tr.replace(/<w:tc>[\s\S]*?<\/w:tc>/g, (tc) => fill(tc, r, ++c));
  });
};

/** Ulangi isi template satu kali per alat, tiap alat mulai di halaman baru. */
export function buildF644Docx(template: Uint8Array, data: F644Data, alat: LabEquipment[]): Uint8Array {
  const files = unzipSync(template);
  const xml = strFromU8(files['word/document.xml']);
  const start = xml.indexOf('<w:body>') + '<w:body>'.length;
  const end = xml.lastIndexOf('<w:sectPr');
  const proto = xml.slice(start, end);
  let drawingId = 100;

  const forms = alat.map((a, i) => {
    let body = proto;
    const h = hasilAlat(data, a);
    for (const [label, value] of [...alatInfo(a, data.ruangLingkup), ['Lokasi', h.lokasi] as const]) {
      body = body.replace(/<w:p[ >][\s\S]*?<\/w:p>/g, (p) =>
        p.includes(label) ? p.replace(/<w:t(?: [^>]*)?>:<\/w:t>/, () => text(`: ${value}`)) : p);
    }

    body = body.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g, (t) => {
      if (t.includes('Bagian yang Diperiksa')) {
        return isiSel(t, (tc, r, c) =>
          r < 2 ? tc : c === 2 || c === 3 ? selKotak(tc, h.fisik[r - 2] === (c === 2)) : c === 4 ? selTeks(tc, ketItem(h, 'fisik', r - 2)) : tc);
      }
      if (t.includes('Item yang Diperiksa')) return isiSel(t, (tc, r, c) => (r >= 1 && c === 4 ? selTeks(tc, ketItem(h, 'fungsi', r - 1)) : tc));
      if (t.includes('Layak digunakan')) return isiSel(t, (tc, r, c) => (c === 0 ? selKotak(tc, h.kesimpulan === r) : tc));
      return t;
    });

    let f = 0;
    body = body.replace(/<w:r(?: [^>]*)?><w:rPr>((?:(?!<\/w:r>)[\s\S])*?)<\/w:rPr><w:t(?: [^>]*)?>(Berfungsi|Lulus|Normal|Ya)\/(Tidak|Gagal)( \*)<\/w:t><\/w:r>/g,
      (_m, rPr: string, ya: string, tidak: string, bintang: string) => {
        const v = h.fungsi[f++];
        const run = (s: string, coret: boolean) => `<w:r><w:rPr>${coret ? '<w:strike w:val="1"/>' : ''}${rPr}</w:rPr>${text(s)}</w:r>`;
        return run(ya, v === false) + run('/', false) + run(tidak, v === true) + run(bintang, false);
      });

    if (h.catatan.trim()) body = body.replace(/\.{40,}/, () => esc(h.catatan.trim()));
    body = body.replace(/Tempat, tanggal\/bulan\/tahun/, () => esc(tanggalSurat(data)));
    const nama = [data.manajerTeknis, data.petugas];
    let n = 0;
    body = body.replace(/\(\.{5,}\)/g, (m) => {
      const s = nama[n++]?.trim();
      return s ? `(${esc(s)})` : m;
    });
    body = body.replace(/(<wp:docPr [^>]*?id=")\d+"/g, (_m, p: string) => `${p}${drawingId++}"`);
    const pemisah = i ? '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr><w:r><w:br w:type="page"/></w:r></w:p>' : '';
    return pemisah + body;
  });

  files['word/document.xml'] = strToU8(xml.slice(0, start) + forms.join('') + xml.slice(end));
  return zipSync(files);
}