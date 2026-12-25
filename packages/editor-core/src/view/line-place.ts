import { inlineText } from '../commands/input';
import type { NodeId } from '../model/node.types';
import { SelectionKind, type EditorState } from '../state/state.types';
import { changeBetween, commonPrefix, commonSuffix } from './text-diff';

export interface LinePlace {
  readonly id: NodeId;
  readonly start: number;
  readonly text: string;
  readonly offset: number;
}

export const placeIn = ({ doc, selection }: EditorState): LinePlace | undefined => {
  if (selection.kind !== SelectionKind.Text) {
    return undefined;
  }

  const pos = Math.max(selection.anchor, selection.head);
  const { parent, parentOffset } = doc.resolve(pos);

  return doc.schema.nodes.get(parent.type)?.inlineContent === true
    ? { id: parent.id, start: pos - parentOffset, text: inlineText(parent), offset: parentOffset }
    : undefined;
};

const lostFrom = (text: string, { text: before, offset }: LinePlace): boolean => {
  const change = changeBetween(before, text);

  return offset > change.from && offset <= change.to;
};

const continues = (now: LinePlace, before: LinePlace): boolean =>
  before.text === '' ||
  commonSuffix(before.text.slice(0, before.offset), now.text.slice(0, now.offset), 0) > 0 ||
  commonPrefix(before.text.slice(before.offset), now.text.slice(now.offset)) > 0;

export const strayedFrom = (
  before: LinePlace | undefined,
  now: LinePlace | undefined,
  standing: string | undefined,
): LinePlace | undefined => {
  if (before === undefined || now === undefined || before.id === now.id) {
    return undefined;
  }

  const gone = standing === undefined || lostFrom(standing, before);

  return gone && continues(now, before) ? now : undefined;
};
