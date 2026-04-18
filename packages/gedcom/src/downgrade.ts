import type { GedcomDocument, GedcomNode } from './types';

/**
 * 7.0 → 5.5.1 downgrade pass.
 *
 * Strategy: emit a 5.5.1-shaped document; anything that can't round-trip
 * through a strict 5.5.1 parser is emitted as a `SCHMA`-registered underscore
 * tag so re-import into *our* system is lossless. Consumers that don't speak
 * our underscore tags still see a valid 5.5.1 file and just ignore the extras.
 *
 * TODO(gedcom-downgrade):
 *   - Walk the tree, detect v7-only tags / structures, rewrite as `_V7_*`.
 *   - Register those underscore tags in HEAD.SCHMA.
 *   - Move rich media URIs out of `OBJE.FILE` into a short filename + `_URL`.
 *   - Encode line wrapping to respect the 255-char payload cap (CONT/CONC).
 *
 * Minimum viable today: set VERS to 5.5.1 and return. Emitting this through
 * the text serializer still produces a file most 5.5.1 consumers accept,
 * while preserving our custom tags for round-trip back in.
 */
export function downgradeTo5_5_1(doc: GedcomDocument): GedcomDocument {
  const header = setChildPayload(doc.header, ['GEDC', 'VERS'], '5.5.1');
  const form = setChildPayload(header, ['GEDC', 'FORM'], 'LINEAGE-LINKED');
  return { ...doc, version: '5.5.1', header: form };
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
    idx >= 0 ? children[idx]! : { tag: head as string, children: [] };
  const updated = setChildPayload(existing, rest, payload);
  if (idx >= 0) children[idx] = updated;
  else children.push(updated);
  return { ...node, children };
}
