import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { tanggalSurat, type ProgramData, type ProgramForm, type ProgramRow } from './programTypes';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const W = 14570;
const COLS = [700, 2900, 3900, 1900, 2000, 1900, 1270];
const BORDER = ['top', 'left', 'bottom', 'right'].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join('');

const run = (t: string, o: { b?: boolean; sz?: number } = {}) =>
  `<w:r><w:rPr>${o.b ? '<w:b/>' : ''}<w:sz w:val="${o.sz ?? 20}"/><w:szCs w:val="${o.sz ?? 20}"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;

const para = (t: string, o: { b?: boolean; sz?: number; jc?: string; before?: number; after?: number; keep?: boolean } = {}) =>
  `<w:p><w:pPr>${o.keep ? '<w:keepNext/>' : ''}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 0}"/><w:jc w:val="${o.jc ?? 'center'}"/></w:pPr>${t ? run(t, o) : ''}</w:p>`;

const cell = (w: number, content: string) =>
  `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:tcBorders>${BORDER}</w:tcBorders><w:vAlign w:val="center"/></w:tcPr>${content}</w:tc>`;

const baris = (vals: string[], o: { b?: boolean; head?: boolean }) =>
  `<w:tr><w:trPr><w:cantSplit/>${o.head ? '<w:tblHeader/>' : ''}<w:trHeight w:val="${o.head ? 560 : 640}" w:hRule="atLeast"/></w:trPr>${vals
    .map((v, i) => cell(COLS[i], para(v || '', { b: o.b })))
    .join('')}</w:tr>`;

const tanpaGaris = (w: number, content: string) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr>${content}</w:tc>`;

/** Susun dokumen program kalibrasi: judul, tabel (judul kolom berulang), lalu tanda tangan. */
export function buildProgramDocx(template: Uint8Array, form: ProgramForm, data: ProgramData, rows: ProgramRow[]): Uint8Array {
  const files = unzipSync(template);
  const nama = (n: string) => (n.trim() ? `(${n.trim()})` : '(....................................)');

  const tabel =
    `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/><w:tblInd w:w="0" w:type="dxa"/><w:tblLayout w:type="fixed"/>` +
    `<w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${COLS.map((c) => `<w:gridCol w:w="${c}"/>`).join('')}</w:tblGrid>` +
    baris(['No', 'Nama Alat', 'Merek / Tipe / No.', 'Parameter', 'Tertelusur ke', 'Rencana Kalibrasi', 'Ket'], { b: true, head: true }) +
    (rows.length ? rows : [{ no: 0, namaAlat: '', identitas: '', parameter: '', tertelusur: '', rencana: '', ket: '' }])
      .map((r) => baris([r.no ? String(r.no) : '', r.namaAlat, r.identitas, r.parameter, r.tertelusur, r.rencana, r.ket], {}))
      .join('') +
    '</w:tbl>';

  const half = W / 2;
  const ttd =
    `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${half}"/><w:gridCol w:w="${half}"/></w:tblGrid>` +
    `<w:tr><w:trPr><w:cantSplit/></w:trPr>` +
    tanpaGaris(half, para('\u00a0', { keep: true }) + para('MANAJER TEKNIS', { keep: true }) + para('', { before: 700, keep: true }) + para(nama(data.manajerTeknis), { keep: true })) +
    tanpaGaris(half, para(tanggalSurat(data), { keep: true }) + para('PETUGAS PENGENDALI PERALATAN', { keep: true }) + para('', { before: 700, keep: true }) + para(nama(data.petugas), { keep: true })) +
    `</w:tr><w:tr><w:trPr><w:cantSplit/></w:trPr>` +
    `<w:tc><w:tcPr><w:tcW w:w="${W}" w:type="dxa"/><w:gridSpan w:val="2"/></w:tcPr>` +
    para('MENGETAHUI', { before: 240, keep: true }) + para('MANAJER MUTU', { keep: true }) + para('', { before: 700, keep: true }) + para(nama(data.manajerMutu)) +
    '</w:tc>' +
    `</w:tr></w:tbl>`;

  const body =
    para(form.judul, { b: true, sz: 24, before: 120, after: 60 }) +
    para(`TAHUN : ${data.tahun}`, { b: true, sz: 22, after: 200 }) +
    tabel +
    para('', { after: 200 }) +
    ttd;

  files['word/document.xml'] = strToU8(strFromU8(files['word/document.xml']).replace('<!--BODY-->', body));
  files['word/footer1.xml'] = strToU8(strFromU8(files['word/footer1.xml']).replace('@@KODE@@', esc(form.code)));
  return zipSync(files);
}