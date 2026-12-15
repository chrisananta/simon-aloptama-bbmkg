export interface TextSegment {
  text: string;
  italic: boolean;
}

/** "Lampu *Logger* menyala" -> [{Lampu , false}, {Logger, true}, { menyala, false}]. Tanda * dipakai untuk cetak miring. */
export function parseItalic(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  const re = /\*([^*\n]+)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input)) !== null) {
    if (m.index > last) segments.push({ text: input.slice(last, m.index), italic: false });
    segments.push({ text: m[1], italic: true });
    last = m.index + m[0].length;
  }
  if (last < input.length) segments.push({ text: input.slice(last), italic: false });
  return segments;
}