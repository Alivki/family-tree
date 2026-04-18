import type { GedcomDocument, GedcomNode } from './types';
import { downgradeTo5_5_1 } from './downgrade';

export type ExportFormat = 'v7-text' | 'v7-json' | 'v5.5.1-text';

export function serializeGedcom(
  doc: GedcomDocument,
  format: ExportFormat,
): string {
  if (format === 'v7-json') return JSON.stringify(toJson(doc), null, 2);
  const target = format === 'v5.5.1-text' ? downgradeTo5_5_1(doc) : doc;
  return serializeText(target);
}

/**
 * GEDCOM 7 JSON representation — spec-defined shape. Mirrors the canonical
 * tree but with `type`/`value`/`sub` keys per the v7 JSON binding.
 */
function toJson(doc: GedcomDocument): unknown {
  return {
    header: nodeToJson(doc.header),
    records: doc.records.map(nodeToJson),
    trailer: doc.trailer ? nodeToJson(doc.trailer) : null,
  };
}

function nodeToJson(node: GedcomNode): unknown {
  return {
    tag: node.tag,
    ...(node.xref ? { xref: node.xref } : {}),
    ...(node.payload != null ? { value: node.payload } : {}),
    ...(node.children.length ? { sub: node.children.map(nodeToJson) } : {}),
  };
}

function serializeText(doc: GedcomDocument): string {
  const out: string[] = [];
  writeNode(out, doc.header, 0);
  for (const rec of doc.records) writeNode(out, rec, 0);
  writeNode(out, doc.trailer ?? { tag: 'TRLR', children: [] }, 0);
  return out.join('\n') + '\n';
}

function writeNode(out: string[], node: GedcomNode, level: number): void {
  const parts: string[] = [String(level)];
  if (node.xref) parts.push(node.xref);
  parts.push(node.tag);
  if (node.payload != null && node.payload !== '') parts.push(node.payload);
  out.push(parts.join(' '));
  for (const child of node.children) writeNode(out, child, level + 1);
}
