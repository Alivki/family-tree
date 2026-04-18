import type { GedcomDocument, GedcomNode } from './types';

/**
 * 5.5 / 5.5.1 → 7.0 upgrade pass.
 *
 * This is a minimal pragmatic upgrade: flip the HEAD.GEDC.VERS stamp, leave
 * records structurally intact. The FamilySearch converter does a lot more
 * (tag renames, ANSEL→UTF-8, NAME payload splitting into GIVN/SURN subs, etc.)
 * and remaining transforms are marked TODO — fill in as the migration
 * corpus grows. Because the canonical form is a faithful tree, downstream code
 * never breaks on un-upgraded subtrees; it just sees legacy tags.
 *
 * TODO(gedcom-upgrade):
 *   - Rename deprecated 5.5.1 tags (e.g. `_PRIM` → `NO @.PRIM@` etc.).
 *   - Split `NAME "Anna /Røed/"` payload into explicit GIVN + SURN subs.
 *   - Convert ANSEL encoding at parse time (read-gedcom does this already).
 *   - Normalize DATE phrases.
 */
export function upgradeTo7(doc: GedcomDocument): GedcomDocument {
  const header = setChildPayload(doc.header, ['GEDC', 'VERS'], '7.0');
  return { ...doc, version: '7.0', header };
}

function setChildPayload(
  node: GedcomNode,
  path: string[],
  payload: string,
): GedcomNode {
  if (path.length === 0) return { ...node, payload };
  const [head, ...rest] = path;
  const children = [...node.children];
  const idx = children.findIndex((c) => c.tag === head);
  const existing: GedcomNode =
    idx >= 0
      ? children[idx]!
      : { tag: head as string, children: [] };
  const updated = setChildPayload(existing, rest, payload);
  if (idx >= 0) children[idx] = updated;
  else children.push(updated);
  return { ...node, children };
}
