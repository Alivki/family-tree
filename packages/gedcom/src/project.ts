/**
 * canonical tree  →  projection rows (person, family, event, media, source).
 *
 * Pure function. Must be deterministic: same input in, same rows out. The
 * import pipeline and the PATCH-merge pipeline both call this, so the
 * invariant "projection matches canonical" holds for every mutation path.
 *
 * The current implementation handles the core INDI / FAM / OBJE / SOUR shapes.
 * Events with embedded DATE / PLAC are extracted. Unknown children stay on
 * each record's `raw` slice — nothing is lost.
 */

import type {
  CanonicalEvent,
  CanonicalFamily,
  CanonicalMedia,
  CanonicalPerson,
  CanonicalSource,
  ChildRelationship,
  GedcomDocument,
  GedcomNode,
} from './types';

export interface Projection {
  people: CanonicalPerson[];
  families: CanonicalFamily[];
  media: CanonicalMedia[];
  sources: CanonicalSource[];
  /** event rows with parent entity (person or family) xref */
  events: (CanonicalEvent & {
    ownerKind: 'person' | 'family';
    ownerXref: string;
  })[];
}

export function projectCanonical(doc: GedcomDocument): Projection {
  const people: CanonicalPerson[] = [];
  const families: CanonicalFamily[] = [];
  const media: CanonicalMedia[] = [];
  const sources: CanonicalSource[] = [];
  const events: Projection['events'] = [];

  for (const rec of doc.records) {
    switch (rec.tag) {
      case 'INDI': {
        const p = projectPerson(rec);
        people.push(p);
        for (const ev of collectEvents(rec)) {
          events.push({ ...ev, ownerKind: 'person', ownerXref: p.xref });
        }
        break;
      }
      case 'FAM': {
        const f = projectFamily(rec);
        families.push(f);
        for (const ev of collectEvents(rec)) {
          events.push({ ...ev, ownerKind: 'family', ownerXref: f.xref });
        }
        break;
      }
      case 'OBJE':
        media.push(projectMedia(rec));
        break;
      case 'SOUR':
        sources.push(projectSource(rec));
        break;
      default:
        break;
    }
  }
  return { people, families, media, sources, events };
}

function projectPerson(rec: GedcomNode): CanonicalPerson {
  const nameNode = rec.children.find((c) => c.tag === 'NAME');
  const { given, surname } = splitName(nameNode);
  const sex = rec.children.find((c) => c.tag === 'SEX')?.payload ?? undefined;
  const birth = projectEvent(rec, 'BIRT');
  const death = projectEvent(rec, 'DEAT');
  const notes = rec.children
    .filter((c) => c.tag === 'NOTE')
    .map((c) => c.payload ?? '')
    .join('\n') || undefined;
  const primaryMediaXref = rec.children.find(
    (c) => c.tag === 'OBJE' && c.xref,
  )?.xref ?? undefined;
  return {
    xref: rec.xref ?? '',
    givenName: given,
    surname,
    sex: sex as CanonicalPerson['sex'],
    ...(birth ? { birth } : {}),
    ...(death ? { death } : {}),
    ...(notes ? { notes } : {}),
    ...(primaryMediaXref ? { primaryMediaXref } : {}),
    raw: rec,
  };
}

function projectFamily(rec: GedcomNode): CanonicalFamily {
  const husbandXref = rec.children.find((c) => c.tag === 'HUSB')?.payload
    ?? rec.children.find((c) => c.tag === 'HUSB')?.xref
    ?? undefined;
  const wifeXref = rec.children.find((c) => c.tag === 'WIFE')?.payload
    ?? rec.children.find((c) => c.tag === 'WIFE')?.xref
    ?? undefined;
  const childXrefs = rec.children
    .filter((c) => c.tag === 'CHIL')
    .map((c) => ({
      xref: (c.payload ?? c.xref ?? '').trim(),
      relationship: mapChildRelationship(c),
    }))
    .filter((c) => c.xref.length > 0);
  const marriage = projectEvent(rec, 'MARR');
  return {
    xref: rec.xref ?? '',
    ...(husbandXref ? { husbandXref } : {}),
    ...(wifeXref ? { wifeXref } : {}),
    childXrefs,
    ...(marriage ? { marriage } : {}),
    raw: rec,
  };
}

function projectMedia(rec: GedcomNode): CanonicalMedia {
  const files = rec.children
    .filter((c) => c.tag === 'FILE')
    .map((c) => {
      const mime = c.children.find((x) => x.tag === 'FORM')?.payload;
      return {
        path: c.payload ?? '',
        ...(mime ? { mime } : {}),
      };
    })
    .filter((f) => f.path.length > 0);
  return { xref: rec.xref ?? '', files, raw: rec };
}

function projectSource(rec: GedcomNode): CanonicalSource {
  const title = rec.children.find((c) => c.tag === 'TITL')?.payload;
  const author = rec.children.find((c) => c.tag === 'AUTH')?.payload;
  const publication = rec.children.find((c) => c.tag === 'PUBL')?.payload;
  return {
    xref: rec.xref ?? '',
    ...(title ? { title } : {}),
    ...(author ? { author } : {}),
    ...(publication ? { publication } : {}),
    raw: rec,
  };
}

function collectEvents(rec: GedcomNode): CanonicalEvent[] {
  // Structured events we recognize at any level under a record.
  const known = new Set([
    'BIRT', 'DEAT', 'MARR', 'RESI', 'BAPM', 'BURI', 'EVEN', 'DIV',
  ]);
  const out: CanonicalEvent[] = [];
  for (const child of rec.children) {
    if (known.has(child.tag)) {
      const ev = projectEvent(rec, child.tag);
      if (ev) out.push(ev);
    }
  }
  return out;
}

function projectEvent(rec: GedcomNode, tag: string): CanonicalEvent | undefined {
  const node = rec.children.find((c) => c.tag === tag);
  if (!node) return undefined;
  const dateRaw = node.children.find((c) => c.tag === 'DATE')?.payload;
  const place = node.children.find((c) => c.tag === 'PLAC')?.payload;
  const { start, end } = parseDate(dateRaw);
  return {
    type: tag,
    ...(dateRaw ? { dateRaw } : {}),
    ...(start ? { dateStart: start } : {}),
    ...(end ? { dateEnd: end } : {}),
    ...(place ? { place } : {}),
  };
}

function splitName(node: GedcomNode | undefined): {
  given?: string;
  surname?: string;
} {
  if (!node) return {};
  const givn = node.children.find((c) => c.tag === 'GIVN')?.payload;
  const surn = node.children.find((c) => c.tag === 'SURN')?.payload;
  if (givn || surn) {
    return {
      ...(givn ? { given: givn } : {}),
      ...(surn ? { surname: surn } : {}),
    };
  }
  // Parse GEDCOM name payload: "Anna Birgitte /Røed/ Jr."
  const payload = node.payload ?? '';
  const m = /^(.*?)\s*\/([^/]*)\/\s*(.*)$/.exec(payload);
  if (m) {
    return {
      ...(m[1] ? { given: m[1].trim() } : {}),
      ...(m[2] ? { surname: m[2].trim() } : {}),
    };
  }
  return { given: payload.trim() || undefined };
}

function mapChildRelationship(node: GedcomNode): ChildRelationship | undefined {
  const pedi = node.children.find((c) => c.tag === 'PEDI')?.payload;
  if (!pedi) return 'birth';
  const p = pedi.toLowerCase();
  if (p === 'adopted') return 'adopted';
  if (p === 'foster') return 'foster';
  if (p === 'step') return 'step';
  if (p === 'birth') return 'birth';
  return 'unknown';
}

/**
 * Very light GEDCOM date parsing. Handles: exact (1840), year-month-day,
 * ABT/EST/CAL (approximate), BEF/AFT (before/after), BET...AND (range).
 * Anything else → undefined start/end, but `dateRaw` preserves verbatim.
 */
function parseDate(raw: string | null | undefined): {
  start?: string;
  end?: string;
} {
  if (!raw) return {};
  const s = raw.trim().toUpperCase();
  const iso = (y: string, m?: string, d?: string) =>
    `${y.padStart(4, '0')}${m ? `-${pad(m)}` : ''}${d ? `-${pad(d)}` : ''}`;
  const one = /^(\d{1,4})(?:\s+(\w+))?(?:\s+(\d{1,4}))?$/;

  const bet = /^BET\s+(.+?)\s+AND\s+(.+)$/.exec(s);
  if (bet) {
    const a = parseSingle(bet[1]!);
    const b = parseSingle(bet[2]!);
    return { ...(a ? { start: a } : {}), ...(b ? { end: b } : {}) };
  }
  const bef = /^BEF\s+(.+)$/.exec(s);
  if (bef) {
    const a = parseSingle(bef[1]!);
    return a ? { end: a } : {};
  }
  const aft = /^AFT\s+(.+)$/.exec(s);
  if (aft) {
    const a = parseSingle(aft[1]!);
    return a ? { start: a } : {};
  }
  const approx = /^(?:ABT|EST|CAL)\s+(.+)$/.exec(s);
  if (approx) {
    const a = parseSingle(approx[1]!);
    return a ? { start: a, end: a } : {};
  }
  const single = parseSingle(s);
  if (single) return { start: single, end: single };
  const m = one.exec(s);
  if (m) return { start: iso(m[1]!) };
  return {};
}

function parseSingle(raw: string): string | undefined {
  const s = raw.trim();
  const ymd = /^(\d{1,2})\s+([A-Z]+)\s+(\d{3,4})$/.exec(s);
  const months: Record<string, string> = {
    JAN: '01', FEB: '02', MAR: '03', APR: '04', MAY: '05', JUN: '06',
    JUL: '07', AUG: '08', SEP: '09', OCT: '10', NOV: '11', DEC: '12',
  };
  if (ymd) {
    const mon = months[ymd[2]!];
    if (!mon) return undefined;
    return `${ymd[3]!.padStart(4, '0')}-${mon}-${pad(ymd[1]!)}`;
  }
  const ym = /^([A-Z]+)\s+(\d{3,4})$/.exec(s);
  if (ym) {
    const mon = months[ym[1]!];
    if (!mon) return undefined;
    return `${ym[2]!.padStart(4, '0')}-${mon}`;
  }
  const y = /^(\d{3,4})$/.exec(s);
  if (y) return y[1]!.padStart(4, '0');
  return undefined;
}

function pad(v: string): string {
  return v.length === 1 ? `0${v}` : v;
}
