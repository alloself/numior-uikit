import { sortBy } from 'lodash-es';
import { inlineText } from '../commands/input';
import type { InputIntent } from '../state/input.types';
import { nearestCursor } from '../state/selection';
import {
  descAround,
  heldFrom,
  redrawContent,
  releaseLine,
  textblockAround,
  widgetAround,
  type Desc,
  type ElementDesc,
  type ViewContext,
} from './desc';
import type { ViewHost } from './host.types';
import { composedText, followLine, whileCaretStood, type HeldLine } from './held-line';
import { placeIn, strayedFrom, type LinePlace } from './line-place';
import { contentStart } from './positions';
import { commonPrefix, commonSuffix } from './text-diff';
import { DescKind, DomName } from './view.types';

interface Seen {
  readonly text: string;
  readonly caret: number | undefined;
}

export interface DomWatch {
  ignoreOwn(): void;
  startComposition(): void;
  endComposition(): void;
  destroy(): void;
}

const ATOM = '￼';

const isLeafDom = (context: ViewContext, node: Node): boolean => {
  const desc = context.descs.get(node);

  return desc?.kind === DescKind.Element && desc.contentDOM === null && desc.dom === node;
};

const readInline = (context: ViewContext, parent: Node): string => {
  let text = '';

  for (const child of parent.childNodes) {
    if (isLeafDom(context, child)) {
      text += ATOM;
    } else if (child instanceof Text) {
      text += child.data;
    } else if (child.nodeName !== DomName.Br) {
      text += readInline(context, child);
    }
  }
  return text;
};

const sizeOf = (context: ViewContext, node: Node): number => {
  if (isLeafDom(context, node)) {
    return 1;
  }
  return node instanceof Text ? node.data.length : readInline(context, node).length;
};

const offsetWithin = (context: ViewContext, parent: Node, target: Node, offset: number): number => {
  const children = [...parent.childNodes];

  if (parent === target) {
    return children.slice(0, offset).reduce((sum, child) => sum + sizeOf(context, child), 0);
  }
  let count = 0;

  for (const child of children) {
    if (child === target && child instanceof Text) {
      return count + offset;
    }
    if (child.contains(target)) {
      return count + (isLeafDom(context, child) ? 0 : offsetWithin(context, child, target, offset));
    }
    count += sizeOf(context, child);
  }
  return count;
};

const caretIn = (context: ViewContext, content: Node): number | undefined => {
  const selection = content.ownerDocument?.getSelection();
  const focus = selection?.focusNode;

  return focus === null || focus === undefined || !content.contains(focus)
    ? undefined
    : offsetWithin(context, content, focus, selection?.focusOffset ?? 0);
};

const isTextblock = (context: ViewContext, desc: ElementDesc): boolean =>
  context.schema.nodes.get(desc.node.type)?.inlineContent === true;

const stayedTextblock = (context: ViewContext, desc: Desc | undefined): boolean =>
  desc?.kind === DescKind.Element && desc.dom.isConnected && isTextblock(context, desc);

const seenIn = (context: ViewContext, desc: ElementDesc): Seen | undefined =>
  desc.contentDOM === null
    ? undefined
    : {
        text: readInline(context, desc.contentDOM),
        caret: caretIn(context, desc.contentDOM),
      };

const intentOf = (
  context: ViewContext,
  desc: ElementDesc,
  seen: Seen | undefined,
): InputIntent | undefined => {
  const model = inlineText(desc.node);

  if (seen === undefined || !isTextblock(context, desc) || seen.text === model) {
    return undefined;
  }
  const prefix = commonPrefix(model, seen.text);
  const suffix = commonSuffix(model, seen.text, prefix);
  const start = contentStart(desc);

  return {
    kind: 'compose',
    text: seen.text.slice(prefix, seen.text.length - suffix).replaceAll(ATOM, ''),
    range: { from: start + prefix, to: start + model.length - suffix },
    caret: seen.caret === undefined ? undefined : start + seen.caret,
  };
};

const topOf = (desc: ElementDesc): ElementDesc => {
  let top = desc;

  while (top.parent !== null && top.parent.parent !== null) {
    top = top.parent;
  }
  return top;
};

const lineAtCaret = (host: ViewHost): ElementDesc | undefined => {
  const focus = host.root.ownerDocument.getSelection()?.focusNode ?? null;
  const desc = host.root.contains(focus) ? textblockAround(host.context, focus) : undefined;

  return desc !== undefined && isTextblock(host.context, desc) ? desc : undefined;
};

export const wasMoved = (context: ViewContext, line: ElementDesc): boolean =>
  !line.dom.isConnected && context.byId.get(line.node.id) !== line;

const standingText = (context: ViewContext, line: ElementDesc): string | undefined => {
  const standing = context.byId.get(line.node.id);

  return standing === undefined ? undefined : (standing.held?.text ?? inlineText(standing.node));
};

const composedIntents = (
  start: number,
  held: HeldLine,
  { text: shown, caret: seen }: Seen,
): readonly InputIntent[] => {
  const { edits, caret } = composedText(held, shown, seen);

  return edits.map(({ from, to, text }, index) => {
    const written = text.replaceAll(ATOM, '');
    const isLast = index === edits.length - 1;
    const after = isLast && written === text ? caret : undefined;

    return {
      kind: 'compose',
      text: written,
      range: { from: start + from, to: start + to },
      caret: start + (after ?? from + written.length),
    };
  });
};

export const createDomWatch = (
  host: ViewHost,
  apply: (intent: InputIntent) => void,
  redrawn: () => void,
  restored: () => void,
): DomWatch => {
  const pending = new Set<ElementDesc>();
  let composing = false;
  let observer: MutationObserver | undefined;

  const mirrorJoins = (container: ElementDesc): void => {
    const joined = container.children.filter(
      (child, index): child is ElementDesc =>
        child.kind === DescKind.Element &&
        !child.dom.isConnected &&
        isTextblock(host.context, child) &&
        stayedTextblock(host.context, container.children[index - 1]),
    );

    for (const desc of joined.toReversed()) {
      const state = host.state();

      host.dispatch(state.tr.setSelection(nearestCursor(state.doc, contentStart(desc))), 'key');
      apply({ kind: 'delete', direction: 'backward', unit: 'character' });
    }
  };

  const bringBack = (line: ElementDesc, place: LinePlace | undefined): void => {
    const { context } = host;
    const now = placeIn(host.state());
    const strayed = strayedFrom(place, now, standingText(context, line));
    const held = heldFrom(line, place);
    const seen = seenIn(context, line);
    const standing = releaseLine(context, line, host.state().doc.root);

    redrawn();
    observer?.takeRecords();
    if (seen !== undefined && strayed !== undefined) {
      const followed = followLine(whileCaretStood(held), strayed.text, strayed.offset);

      composedIntents(strayed.start, followed, seen).forEach(apply);
    } else if (seen !== undefined && standing !== undefined && isTextblock(context, standing)) {
      const caret = now?.id === standing.node.id ? now.offset : undefined;
      const followed = followLine(held, inlineText(standing.node), caret);

      composedIntents(contentStart(standing), followed, seen).forEach(apply);
    }
    restored();
  };

  const settleComposed = (): void => {
    const { context } = host;
    const { composed: line, place } = context;

    context.composed = undefined;
    context.place = undefined;
    if (line === undefined) {
      return;
    }

    const lags =
      line.held !== undefined ||
      wasMoved(context, line) ||
      strayedFrom(place, placeIn(host.state()), standingText(context, line)) !== undefined;

    if (!lags) {
      return;
    }

    pending.delete(line);
    bringBack(line, place);
  };

  const flush = (): void => {
    const blocks = sortBy([...pending], (desc) => !isTextblock(host.context, desc));

    const containers = blocks.filter((desc) => !isTextblock(host.context, desc));
    const seen = new Map(blocks.map((desc) => [desc, seenIn(host.context, desc)]));

    pending.clear();
    containers.forEach(mirrorJoins);

    for (const desc of blocks) {
      if (!desc.dom.isConnected) {
        continue;
      }

      const intent = intentOf(host.context, desc, seen.get(desc));

      redrawContent(host.context, desc);
      redrawn();
      observer?.takeRecords();
      if (intent === undefined) {
        continue;
      }

      apply(intent);
    }

    if (containers.length === 0 && !blocks.some((desc) => seen.get(desc)?.caret !== undefined)) {
      return;
    }

    restored();
  };

  const collect = (records: readonly MutationRecord[]): void => {
    for (const record of records) {
      if (widgetAround(host.context, record.target)) {
        continue;
      }

      const desc =
        textblockAround(host.context, record.target) ?? descAround(host.context, record.target);

      if (desc?.kind !== DescKind.Element) {
        continue;
      }

      pending.add(desc);
    }
    if (composing) {
      return;
    }

    flush();
  };

  observer = typeof MutationObserver === 'function' ? new MutationObserver(collect) : undefined;
  observer?.observe(host.root, { childList: true, characterData: true, subtree: true });

  return {
    ignoreOwn: () => {
      observer?.takeRecords();
    },
    startComposition: () => {
      const line = lineAtCaret(host);

      composing = true;
      if (line !== undefined) {
        host.fresh(host.rootDesc, topOf(line).index);
      }

      const composed = lineAtCaret(host);
      const place = placeIn(host.state());

      host.context.composed = composed;
      host.context.place = place?.id === composed?.node.id ? place : undefined;
    },
    endComposition: () => {
      collect(observer?.takeRecords() ?? []);
      composing = false;
      settleComposed();
      flush();
    },
    destroy: () => {
      observer?.disconnect();
    },
  };
};
