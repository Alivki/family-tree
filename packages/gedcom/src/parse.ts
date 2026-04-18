import { parse as parseGedcomRaw } from 'parse-gedcom';
import type { GedcomDocument, GedcomNode, GedcomVersion } from './types';
import { upgradeTo7 } from './upgrade';

/**
 * Parse a GEDCOM text buffer. Auto-detects version from HEAD.GEDC.VERS.
 * Any 5.5 / 5.5.1 tree is upgraded to v7 shape. Unknown tags are preserved
 * verbatim in the node tree — the import pipeline must never drop them.
 */
export function parseGedcom(input: string): GedcomDocument {
  const root = parseGedcomRaw(input) as { children?: unknown[] };
  const nodes = normalize(root.children ?? []);
  const header = nodes.find((n) => n.tag === 'HEAD');
  const trailer = nodes.find((n) => n.tag === 'TRLR');
  const records = nodes.filter((n) => n.tag !== 'HEAD' && n.tag !== 'TRLR');

  if (!header) {
    throw new Error('GEDCOM file has no HEAD record');
  }

  const version = detectVersion(header);
  const doc: GedcomDocument = {
    version,
    header,
    records,
    ...(trailer ? { trailer } : {}),
  };
  return version === '7.0' ? doc : upgradeTo7(doc);
}

function detectVersion(header: GedcomNode): GedcomVersion {
  const vers = findPath(header, ['GEDC', 'VERS'])?.payload ?? '';
  if (vers.startsWith('7')) return '7.0';
  if (vers.startsWith('5.5.1')) return '5.5.1';
  return '5.5';
}

function findPath(node: GedcomNode, path: string[]): GedcomNode | undefined {
  let cur: GedcomNode | undefined = node;
  for (const tag of path) {
    cur = cur?.children.find((c) => c.tag === tag);
    if (!cur) return undefined;
  }
  return cur;
}

/** parse-gedcom returns a slightly different shape; normalize to GedcomNode. */
function normalize(raw: unknown): GedcomNode[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeOne);
}

function normalizeOne(raw: unknown): GedcomNode {
  const r = raw as {
    type?: string;
    value?: string | null;
    data?: { xref_id?: string; pointer?: string } | null;
    children?: unknown[];
  };
  return {
    tag: r.type ?? '',
    xref: r.data?.xref_id ?? r.data?.pointer ?? null,
    payload: r.value ?? null,
    children: Array.isArray(r.children) ? r.children.map(normalizeOne) : [],
  };
}
