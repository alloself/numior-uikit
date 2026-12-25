import type { Doc } from '../doc/doc.types';
import { childOffsets } from '../model/node';
import {
  outerOf,
  type Desc,
  type ElementDesc,
  type TextDesc,
  type TextPart,
  type ViewContext,
} from './desc';
import { currentOffset, shownOffset, type HeldLine } from './held-line';
import { DescKind, type DomPoint } from './view.types';

const startOf = (desc: Desc): number => {
  const parent = desc.parent;

  if (parent === null) {
    return -1;
  }
  return contentStart(parent) + (childOffsets(parent.node)[desc.index] ?? 0);
};

export const contentStart = (desc: ElementDesc): number =>
  desc.parent === null ? 0 : startOf(desc) + 1;

const contentEnd = (desc: ElementDesc): number => contentStart(desc) + desc.node.size - 2;

const positionAtChild = (
  context: ViewContext,
  desc: ElementDesc,
  content: HTMLElement,
  index: number,
): number => {
  const nodes = content.childNodes;

  for (let at = index; at < nodes.length; at += 1) {
    const node = nodes[at];
    const child = node === undefined ? undefined : childDesc(context, node);

    if (child !== undefined && child.parent === desc) {
      return startOf(child);
    }
  }
  return contentEnd(desc);
};

const childDesc = (context: ViewContext, node: Node): Desc | undefined => {
  if (!context.chunks.has(node)) {
    return context.descs.get(node);
  }
  for (const block of node.childNodes) {
    const desc = context.descs.get(block);

    if (desc !== undefined) {
      return desc;
    }
  }
  return undefined;
};

const chunkPosition = (context: ViewContext, chunk: Node, offset: number): number => {
  const root = chunk.parentNode;
  const rootDesc = root === null ? undefined : context.descs.get(root);
  const block = chunk.childNodes[offset];
  const desc = block === undefined ? undefined : context.descs.get(block);

  if (desc !== undefined) {
    return startOf(desc);
  }
  if (rootDesc?.kind !== DescKind.Element || !(root instanceof HTMLElement)) {
    throw new RangeError('A chunk lies outside the editor root');
  }
  return positionAtChild(context, rootDesc, root, indexOf(chunk) + 1);
};

const precedes = (container: Node, offset: number, content: HTMLElement): boolean => {
  const child = container.childNodes[offset];

  if (child === undefined) {
    return false;
  }
  return (
    child.contains(content) ||
    (child.compareDocumentPosition(content) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  );
};

const endOfPart = (part: TextPart): number => part.start + part.dom.data.length;

const partsWithin = (desc: TextDesc, node: Node): readonly TextPart[] =>
  desc.parts.filter((part) => node.contains(part.dom));

const textOffsetIn = (desc: TextDesc, node: Node, offset: number): number => {
  const direct = desc.parts.find((part) => part.dom === node);

  if (direct !== undefined) {
    return direct.start + Math.max(0, Math.min(offset, direct.dom.data.length));
  }

  const child = node.childNodes[offset];

  if (child === undefined) {
    const last = partsWithin(desc, node).at(-1);

    return last === undefined ? desc.node.text.length : endOfPart(last);
  }
  return partsWithin(desc, child)[0]?.start ?? (offset === 0 ? 0 : desc.node.text.length);
};

const positionIn = (context: ViewContext, desc: Desc, node: Node, offset: number): number => {
  if (desc.kind === DescKind.Text) {
    return startOf(desc) + textOffsetIn(desc, node, offset);
  }
  const content = desc.contentDOM;

  if (content === null) {
    return startOf(desc) + (offset === 0 ? 0 : 1);
  }
  if (node === content) {
    return positionAtChild(context, desc, content, offset);
  }
  return precedes(node, offset, content) ? contentStart(desc) : contentEnd(desc);
};

const indexOf = (node: Node): number => {
  let index = 0;

  for (let sibling = node.previousSibling; sibling !== null; sibling = sibling.previousSibling) {
    index += 1;
  }
  return index;
};

const heldAround = (
  desc: Desc,
): { readonly line: ElementDesc; readonly held: HeldLine } | undefined => {
  for (let at: Desc | null = desc; at !== null; at = at.parent) {
    if (at.kind === DescKind.Element && at.held !== undefined) {
      return { line: at, held: at.held };
    }
  }
  return undefined;
};

const currentPosition = (desc: Desc, pos: number): number => {
  const around = heldAround(desc);
  const start = around === undefined ? 0 : contentStart(around.line);

  return around === undefined || pos < start
    ? pos
    : start + currentOffset(around.held, pos - start);
};

export const posAtDOM = (context: ViewContext, node: Node, offset: number): number => {
  let current = node;
  let at = offset;

  while (context.descs.get(current) === undefined && !context.chunks.has(current)) {
    const parent = current.parentNode;

    if (parent === null) {
      throw new RangeError('The DOM position lies outside the editor');
    }
    at = indexOf(current) + (at > 0 ? 1 : 0);
    current = parent;
  }

  const desc = context.descs.get(current);

  return desc === undefined
    ? chunkPosition(context, current, at)
    : currentPosition(desc, positionIn(context, desc, current, at));
};

const pointInHeld = (line: ElementDesc, held: HeldLine, offset: number): DomPoint => {
  const shown = shownOffset(held, offset);
  const starts = childOffsets(line.node);
  const index = starts.findLastIndex((start) => start < shown);
  const child = line.children[Math.max(index, 0)];

  return child?.kind === DescKind.Text
    ? pointInText(child, shown - (starts[Math.max(index, 0)] ?? 0))
    : pointBetween(line.contentDOM ?? line.dom, child, index >= 0, index + 1);
};

export const domAtPos = (
  root: ElementDesc,
  doc: Doc,
  pos: number,
  fresh: (parent: ElementDesc, index: number) => void = () => undefined,
): DomPoint => {
  const resolved = doc.resolve(pos);
  let desc = root;

  for (let depth = 0; depth < resolved.depth; depth += 1) {
    fresh(desc, resolved.indexAt(depth));

    const child = desc.children[resolved.indexAt(depth)];

    if (child?.kind !== DescKind.Element) {
      throw new RangeError(`The view does not match the document at ${pos}`);
    }
    if (child.held !== undefined) {
      return pointInHeld(child, child.held, pos - contentStart(child));
    }
    desc = child;
  }
  const child = desc.children[resolved.index];
  const before = desc.children[resolved.index - 1];

  if (resolved.textOffset > 0 && child?.kind === DescKind.Text) {
    return pointInText(child, resolved.textOffset);
  }
  if (before?.kind === DescKind.Text) {
    return pointInText(before, before.node.text.length);
  }
  if (child?.kind === DescKind.Text) {
    return pointInText(child, 0);
  }
  if (desc.contentDOM === null) {
    throw new RangeError(`Position ${pos} lies inside a leaf`);
  }
  return pointBetween(desc.contentDOM, child ?? before, child === undefined, resolved.index);
};

const pointInText = (desc: TextDesc, offset: number): DomPoint => {
  const part = desc.parts.findLast((candidate) => candidate.start < offset) ?? desc.parts[0];

  if (part === undefined) {
    throw new RangeError('A text node has no rendered parts');
  }
  return { node: part.dom, offset: Math.min(offset - part.start, part.dom.data.length) };
};

const pointBetween = (
  content: HTMLElement,
  near: Desc | undefined,
  after: boolean,
  index: number,
): DomPoint => {
  const outer = near === undefined ? undefined : outerOf(near);
  const parent = outer?.parentNode;

  if (outer === undefined || parent === null || parent === undefined || parent === content) {
    return { node: content, offset: Math.min(index, content.childNodes.length) };
  }
  return { node: parent, offset: indexOf(outer) + (after ? 1 : 0) };
};
