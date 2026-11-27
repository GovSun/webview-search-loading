import { parse } from 'mrz';
import { formatDate } from '@mtravel/ui';

/**
 * From OCR text to the data of the sheet.
 *
 * The machine-readable zone (MRZ) is the two or three lines of `A–Z 0–9 <` at the bottom of a passport page or on
 * the back of an ID card (ICAO 9303). It carries the name, the document number, the birth and expiry dates, the sex
 * and the nationality, each protected by a check digit — so a wrong read is detected, not shown to the user.
 */
export type DocumentData = {
  name: string;
  /** «Загран паспорт», «ID-паспорт»… */
  docLabel: string;
  docKind: 'passport' | 'id' | 'other';
  number: string;
  birthDate: string;
  sex: string;
  nationality: string;
  expiry: string;
};

/** The data of the Figma mock-up: shown for the bundled sample, which is too small to read. */
export const SAMPLE_DATA: DocumentData = {
  name: 'OMURBEK KYZY YMYT',
  docLabel: 'Загран паспорт',
  docKind: 'passport',
  number: 'ID3184520',
  birthDate: '2 сен 1995',
  sex: 'Женский',
  nationality: 'Кыргызстан',
  expiry: '12 авг 2031',
};

const COUNTRIES: Record<string, string> = {
  KGZ: 'Кыргызстан', KAZ: 'Казахстан', RUS: 'Россия', UZB: 'Узбекистан', TJK: 'Таджикистан', TKM: 'Туркменистан',
  AZE: 'Азербайджан', ARM: 'Армения', GEO: 'Грузия', BLR: 'Беларусь', UKR: 'Украина', MDA: 'Молдова',
  TUR: 'Турция', CHN: 'Китай', MNG: 'Монголия', IND: 'Индия', PAK: 'Пакистан', ARE: 'ОАЭ', KOR: 'Южная Корея',
  USA: 'США', GBR: 'Великобритания', DEU: 'Германия', D: 'Германия', FRA: 'Франция', ITA: 'Италия', ESP: 'Испания',
};

/** YYMMDD → Date. Birth dates lie in the past; expiry dates are within ±50 years of now. */
function mrzDate(v: string | null | undefined, kind: 'birth' | 'expiry', now = new Date()): Date | null {
  if (!v || !/^\d{6}$/.test(v)) return null;
  const yy = Number(v.slice(0, 2));
  const mm = Number(v.slice(2, 4));
  const dd = Number(v.slice(4, 6));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const nowYY = now.getFullYear() % 100;
  const century = now.getFullYear() - nowYY;
  const year = kind === 'birth' ? (yy > nowYY ? century - 100 + yy : century + yy) : yy > nowYY + 50 ? century - 100 + yy : century + yy;
  return new Date(year, mm - 1, dd);
}

const SIZES = [
  { lines: 2, length: 44 }, // TD3: passport
  { lines: 3, length: 30 }, // TD1: ID card
  { lines: 2, length: 36 }, // TD2
] as const;

/** OCR text → MRZ-like lines: no spaces, upper case, the usual look-alikes of «<» put back. */
export function mrzLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.toUpperCase().replace(/[«‹⟨(\[{]/g, '<').replace(/[^A-Z0-9<]/g, ''))
    .filter((l) => l.length >= 26 && (l.includes('<') || /\d{6}/.test(l)));
}

/** A line read a few characters short or long is trimmed / padded with fillers to the format's length. */
const fit = (line: string, length: number) => (line.length >= length ? line.slice(0, length) : line.padEnd(length, '<'));

/**
 * Ways to bring one read line to the format's length. Besides the plain trim / pad: the usual OCR slips are one
 * doubled or one swallowed character somewhere inside the line, which shifts every field after it — so each single
 * deletion (line one too long) or single filler insertion (one too short) is offered too. The check digits pick
 * the right one.
 */
function variants(line: string, length: number): string[] {
  const out = [fit(line, length)];
  if (line.length === length + 1) for (let i = 0; i < line.length; i++) out.push(line.slice(0, i) + line.slice(i + 1));
  if (line.length === length - 1) for (let i = 0; i <= line.length; i++) out.push(line.slice(0, i) + '<' + line.slice(i));
  return out;
}

type Parsed = ReturnType<typeof parse>;
const digitsHold = (res: Parsed) =>
  ['documentNumberCheckDigit', 'birthDateCheckDigit', 'expirationDateCheckDigit'].every((field) => res.details.some((d) => d.field === field && d.valid));

function tryParse(lines: string[]): Parsed | null {
  try {
    return parse(lines, { autocorrect: true });
  } catch {
    return null;
  }
}

/** The best reading of a block of lines: fully valid if there is one, else one whose key check digits hold. */
function parseBlock(block: string[], length: number): { res: Parsed; lines: string[] } | null {
  const base = block.map((l) => fit(l, length));
  let partial: { res: Parsed; lines: string[] } | null = null;
  // vary one line at a time: two slips in two lines of one photo are rare, and this keeps it to ~100 parses
  for (let i = -1; i < block.length; i++) {
    const options = i < 0 ? [base[0]] : variants(block[i], length).slice(1);
    for (const option of options) {
      const lines = i < 0 ? base : base.map((l, j) => (j === i ? option : l));
      const res = tryParse(lines);
      if (!res) continue;
      if (res.valid) return { res, lines };
      if (!partial && digitsHold(res)) partial = { res, lines };
    }
  }
  return partial;
}

/**
 * Finds an MRZ among the lines and returns the document data, or null.
 * Accepted only when the check digits of the number, the birth date and the expiry date all hold.
 */
export function readMrz(text: string): DocumentData | null {
  const lines = mrzLines(text);
  for (const size of SIZES) {
    for (let i = 0; i + size.lines <= lines.length; i++) {
      const block = lines.slice(i, i + size.lines);
      if (block.some((l) => Math.abs(l.length - size.length) > 3)) continue;
      const hit = parseBlock(block, size.length);
      if (!hit) continue;
      const { res, lines: fitted } = hit;
      const f = res.fields;
      const birth = mrzDate(f.birthDate, 'birth');
      const expiry = mrzDate(f.expirationDate, 'expiry');
      const name = [f.lastName, f.firstName].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      if (!birth || !expiry || !name || !f.documentNumber) continue;
      const code = f.documentCode ?? '';
      const docKind = code.startsWith('P') ? 'passport' : code.startsWith('I') || code.startsWith('A') || code.startsWith('C') ? 'id' : 'other';
      // the parser drops a state code it does not know: take the letters as read then
      const at = size.length === 30 ? 15 : 10; // nationality: TD1 line 2 col 16–18, TD3 / TD2 line 2 col 11–13
      const nat = f.nationality || fitted[1].slice(at, at + 3).replace(/[^A-Z]/g, '') || f.issuingState || '';
      return {
        name,
        docKind,
        docLabel: docKind === 'passport' ? 'Загран паспорт' : docKind === 'id' ? 'ID-паспорт' : 'Документ',
        number: f.documentNumber,
        birthDate: formatDate(birth, { year: true }),
        sex: f.sex === 'female' ? 'Женский' : f.sex === 'male' ? 'Мужской' : 'Не указан',
        nationality: COUNTRIES[nat] ?? (nat || 'Не указано'),
        expiry: formatDate(expiry, { year: true }),
      };
    }
  }
  return null;
}
