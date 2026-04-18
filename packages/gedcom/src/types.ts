/**
 * Canonical GEDCOM 7 data model. v5.5 / 5.5.1 trees are upgraded to this shape on
 * import. Unknown tags ride along as opaque `GedcomNode` children so nothing is
 * silently dropped on round-trip. See .claude/architecture-plan.md §2.
 */

export type GedcomVersion = '5.5' | '5.5.1' | '7.0';

/** Raw structured node — mirrors the GEDCOM 7 data model. */
export interface GedcomNode {
  tag: string;
  xref?: string | null;
  payload?: string | null;
  children: GedcomNode[];
}

/** Top-level document. `records` is a flat list of level-0 structures. */
export interface GedcomDocument {
  version: GedcomVersion;
  header: GedcomNode;
  records: GedcomNode[];
  trailer?: GedcomNode;
}

/** Convenience views projected from the canonical tree. */

export interface CanonicalPerson {
  xref: string;
  givenName?: string;
  surname?: string;
  sex?: 'M' | 'F' | 'U' | 'X';
  birth?: CanonicalEvent;
  death?: CanonicalEvent;
  notes?: string;
  primaryMediaXref?: string;
  /** Slice of canonical tree for this record — preserves unknown tags. */
  raw: GedcomNode;
}

export interface CanonicalFamily {
  xref: string;
  husbandXref?: string;
  wifeXref?: string;
  childXrefs: { xref: string; relationship?: ChildRelationship }[];
  marriage?: CanonicalEvent;
  raw: GedcomNode;
}

export type ChildRelationship =
  | 'birth'
  | 'adopted'
  | 'foster'
  | 'step'
  | 'unknown';

export interface CanonicalEvent {
  type: string;
  dateRaw?: string;
  dateStart?: string;
  dateEnd?: string;
  place?: string;
}

export interface CanonicalMedia {
  xref: string;
  files: { path: string; mime?: string }[];
  raw: GedcomNode;
}

export interface CanonicalSource {
  xref: string;
  title?: string;
  author?: string;
  publication?: string;
  raw: GedcomNode;
}
