/**
 * Pulls the checkable facts (numbers, dates, money, codes) out of a sentence and decides whether a source supports them.
 * Deliberately strict: a figure the source does not contain is unsupported, even if it could be worked out from others.
 */
export interface Fact {
  type: 'date' | 'money' | 'ratio' | 'code' | 'number';
  /** Normalised for comparison. */
  value: string;
  /** For numbers: what is being counted, when the text says so. */
  unit?: string;
  /** As written, for messages. */
  raw: string;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';

const WORDS: Record<string, number> = {
  zero: 0, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const TENS = 'twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety';
const DIGITS = 'two|three|four|five|six|seven|eight|nine';
/** "one" alone is usually a pronoun, so it is not read as a figure. */
const NUMBER_WORD = new RegExp(`\\b(?:(${TENS})[- ](one|${DIGITS})|(${Object.keys(WORDS).join('|')}))\\b`, 'gi');

/** Words that say what a number measures. Two different known units never support each other. */
const UNITS: [RegExp, string][] = [
  [/^(?:°|deg(?:ree)?s?\b)/i, 'degrees'], [/^(?:%|percent\b)/i, 'percent'], [/^(?:min(?:ute)?s?\b|mins\b)/i, 'minutes'],
  [/^(?:sec(?:ond)?s?\b)/i, 'seconds'], [/^(?:visits?|sessions?|treatments?)\b/i, 'visits'], [/^(?:units?)\b/i, 'units'],
  [/^(?:days?)\b/i, 'days'], [/^(?:w(?:ee)?ks?)\b/i, 'weeks'], [/^(?:months?|mos?)\b/i, 'months'], [/^(?:years?|yrs?|yo\b|y\/o)/i, 'years'],
  [/^(?:lbs?|pounds?)\b/i, 'pounds'], [/^(?:ft|feet|foot)\b/i, 'feet'], [/^(?:m|met(?:er|re)s?)\b/i, 'metres'], [/^(?:cm|centimet(?:er|re)s?)\b/i, 'cm'],
  [/^(?:mg|milligrams?)\b/i, 'mg'], [/^(?:mm\s?hg)\b/i, 'mmhg'], [/^(?:reps?|repetitions?)\b/i, 'reps'], [/^(?:sets?)\b/i, 'sets'], [/^(?:steps?|stairs?)\b/i, 'steps'],
];

const pad = (n: number | string) => String(n).padStart(2, '0');
const year = (y: string) => (y.length === 2 ? `20${y}` : y);

/** Straightens typography so copied text compares equal. Keeps meaning-bearing characters. */
export function normalise(text: string): string {
  return text.normalize('NFKC').replace(/[\u2018\u2019\u201B]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, ' ').trim();
}

export function extractFacts(input: string): Fact[] {
  let text = normalise(input);
  const facts: Fact[] = [];
  /** Records matches and blanks them, so the digits of a date are not read again as numbers. */
  const take = (pattern: RegExp, read: (m: RegExpExecArray) => Omit<Fact, 'raw'> | null) => {
    text = text.replace(pattern, (...args) => {
      const groups = args.slice(0, args.findIndex((a) => typeof a === 'number')) as unknown as RegExpExecArray;
      const fact = read(groups);
      if (!fact) return groups[0]!;
      facts.push({ ...fact, raw: groups[0]!.trim() });
      return ' '.repeat(groups[0]!.length);
    });
  };
  const monthIndex = (name: string) => MONTHS.findIndex((m) => m.startsWith(name.toLowerCase().slice(0, 3))) + 1;

  take(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m) => ({ type: 'date', value: `${m[1]}-${m[2]}-${m[3]}` }));
  take(/\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/g, (m) => ({ type: 'date', value: `${year(m[3]!)}-${pad(m[1]!)}-${pad(m[2]!)}` }));
  take(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'gi'), (m) => ({ type: 'date', value: `${m[3]}-${pad(monthIndex(m[1]!))}-${pad(m[2]!)}` }));
  take(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*%)`, 'gi'), (m) => ({ type: 'date', value: `${pad(monthIndex(m[1]!))}-${pad(m[2]!)}` }));
  take(new RegExp(`\\b${MONTH}\\s+(\\d{4})\\b`, 'gi'), (m) => ({ type: 'date', value: `${m[2]}-${pad(monthIndex(m[1]!))}` }));
  take(/\$\s?(\d[\d,]*(?:\.\d{1,2})?)/g, (m) => ({ type: 'money', value: String(Math.round(Number(m[1]!.replaceAll(',', '')) * 100)) }));
  take(/\b(CO|PR|OA|PI)[- ]?(\d{1,3})\b/g, (m) => ({ type: 'code', value: `${m[1]}-${Number(m[2])}` }));
  take(/(?<![\d./-])(\d{1,3})\/(\d{1,3})([+-](?!\d))?(?![\d/])/g, (m) => ({ type: 'ratio', value: `${Number(m[1])}/${Number(m[2])}${m[3] ?? ''}` }));

  const unitAt = (rest: string): string | undefined => {
    const after = rest.replace(/^[\s-]+/, '');
    return UNITS.find(([pattern]) => pattern.test(after))?.[1];
  };
  const snapshot = text;
  for (const m of snapshot.matchAll(/\d+(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)*/g)) {
    const raw = m[0];
    const clean = raw.replaceAll(',', '');
    // "424.24" and "15.220.3" are section references; keep them whole. Plain numbers lose trailing zeros.
    const value = /^\d+(?:\.\d+)?$/.test(clean) && !/^0\d/.test(clean) ? String(Number(clean)) : clean;
    const rest = snapshot.slice(m.index + raw.length);
    // In "0-110 degrees" the unit belongs to both ends.
    const unit = unitAt(rest) ?? unitAt(rest.replace(/^\s*(?:-|to|and)\s*\d+(?:\.\d+)?/, ''));
    facts.push({ type: 'number', value, raw, ...(unit ? { unit } : {}) });
  }
  for (const m of snapshot.matchAll(NUMBER_WORD)) {
    const value = m[1] ? WORDS[m[1].toLowerCase()]! + (m[2]!.toLowerCase() === 'one' ? 1 : WORDS[m[2]!.toLowerCase()]!) : WORDS[m[3]!.toLowerCase()]!;
    const unit = unitAt(snapshot.slice(m.index + m[0].length));
    facts.push({ type: 'number', value: String(value), raw: m[0], ...(unit ? { unit } : {}) });
  }
  return facts;
}

export function supports(source: Fact, fact: Fact): boolean {
  if (fact.type === 'date' && source.type === 'date') {
    // "March 3" is supported by March 3 of any cited year; "March 2026" by any day in it. Never the other way round.
    return source.value === fact.value || (fact.value.length < 10 && source.value.length === 10
      && (fact.value.length === 5 ? source.value.endsWith(`-${fact.value}`) : source.value.startsWith(`${fact.value}-`)));
  }
  if (fact.type === 'ratio' && source.type === 'date' && source.value.length === 10) {
    const [m, d] = fact.value.split('/');
    return source.value.endsWith(`-${pad(m!)}-${pad(d!)}`);
  }
  if (source.type !== fact.type || source.value !== fact.value) return false;
  return !source.unit || !fact.unit || source.unit === fact.unit;
}
