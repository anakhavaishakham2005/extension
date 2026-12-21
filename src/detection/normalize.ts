/** Zero code points of non-ASCII decimal digit blocks (Arabic-Indic, Devanagari, Bengali, ... Malayalam). */
const DIGIT_ZEROS = [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];

const ZERO_WIDTH = new Set([0x200b, 0x200c, 0x200d, 0x2060, 0xfeff, 0x00ad]);

function asciiDigit(codePoint: number): string | null {
  for (const zero of DIGIT_ZEROS) {
    if (codePoint >= zero && codePoint <= zero + 9) return String(codePoint - zero);
  }
  return null;
}

export interface NormalizedText {
  text: string;
  /** Per normalized UTF-16 unit: where it starts/ends in the original. Null when text is unchanged. */
  starts: number[] | null;
  ends: number[] | null;
}

function isPlainAscii(input: string): boolean {
  for (let i = 0; i < input.length; i += 1) {
    if (input.charCodeAt(i) > 127) return false;
  }
  return true;
}

/**
 * Makes matching robust: NFKC (full-width forms), Indic/Arabic digits to ASCII, and zero-width
 * characters removed. Keeps a map back to original offsets.
 */
export function normalizeText(input: string): NormalizedText {
  if (isPlainAscii(input)) return { text: input, starts: null, ends: null };

  let text = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let index = 0;
  for (const ch of input) {
    const origStart = index;
    const origEnd = index + ch.length;
    index = origEnd;
    const codePoint = ch.codePointAt(0) ?? 0;
    if (ZERO_WIDTH.has(codePoint)) continue;
    const out = asciiDigit(codePoint) ?? ch.normalize('NFKC');
    text += out;
    for (let i = 0; i < out.length; i += 1) {
      starts.push(origStart);
      ends.push(origEnd);
    }
  }
  return { text, starts, ends };
}

/** Maps a span in normalized text back to the original text. */
export function mapSpan(norm: NormalizedText, start: number, end: number): [number, number] {
  if (norm.starts === null || norm.ends === null) return [start, end];
  const mappedStart = norm.starts[start] ?? 0;
  const mappedEnd = norm.ends[end - 1] ?? mappedStart;
  return [mappedStart, mappedEnd];
}