import { useClipboard } from '@numior/primitives';
import { computed, shallowRef } from 'vue';
import {
  DrawingKind,
  freshDrawingId,
  insertDrawing,
  placeDrawing,
  removeDrawing,
  toBase64,
  type DrawingContent,
  type DrawingMark,
  type DrawingSize,
  type Sheet,
  type SheetDrawing,
  type WorkbookStep,
} from '../../core';
import { sameClipText } from '../clip-text';
import { lineSizesOf } from '../sheet-cells';
import { layoutStepOf } from '../sheet-layout-step';
import { anchorAt, asideOf, boxOfAnchor } from './drawing-box';
import { nameOf } from './drawing-name';
import type {
  DrawingClip,
  DrawingClipOptions,
  DrawingCopy,
  LineSizes,
  ShownDrawing,
} from './drawings.types';

interface Standing {
  readonly sheet: Sheet;
  readonly drawing: SheetDrawing;
}

const FIRST_MARK: DrawingMark = { row: 0, col: 0, dx: 0, dy: 0 };

const PICTURE_TAG = 'img';

const pictureHtml = (content: DrawingContent): string | undefined =>
  content.kind === DrawingKind.Picture
    ? `<${PICTURE_TAG} src="data:${content.type};base64,${toBase64(content.bytes)}">`
    : undefined;

const contentCopy = (content: DrawingContent): DrawingContent =>
  content.kind === DrawingKind.Chart ? { kind: DrawingKind.Chart, chart: content.chart } : content;

const sizeOf = (sheet: Sheet, drawing: SheetDrawing): DrawingSize =>
  boxOfAnchor(drawing.anchor, lineSizesOf(sheet));

export const canCopyDrawing = ({ content }: SheetDrawing): boolean =>
  content.kind !== DrawingKind.Foreign;

export const useSheetDrawingClip = (options: DrawingClipOptions): DrawingClip => {
  const clipboard = useClipboard();

  const held = shallowRef<DrawingCopy>();

  const cutId = computed(() => {
    const clip = held.value;
    const origin = clip?.cut === true ? clip.origins[0] : undefined;

    return origin?.sheet === options.sheet()?.key ? origin?.id : undefined;
  });

  const standingOf = ({ origins }: DrawingCopy): Standing | undefined => {
    for (const { sheet: key, id } of origins) {
      const sheet = options.book().keyed(key);
      const drawing = sheet?.layout.drawings.find((each) => each.id === id);

      if (sheet !== undefined && drawing !== undefined) {
        return { sheet, drawing };
      }
    }
    return undefined;
  };

  const hold = async (shown: ShownDrawing, cut: boolean): Promise<void> => {
    const { drawing } = shown;
    const label = nameOf(shown);
    const sheet = options.sheet();
    const texts = options.messages();

    if (sheet === undefined) {
      return;
    }
    if (!canCopyDrawing(drawing)) {
      options.notify(texts.drawingNotCopied({ label }));
      return;
    }

    const clip: DrawingCopy = {
      drawing,
      origins: [{ sheet: sheet.key, id: drawing.id }],
      size: sizeOf(sheet, drawing),
      text: label,
      cut,
    };

    held.value = clip;
    options.taken();

    const copied = await clipboard.copyRich({ text: label, html: pictureHtml(drawing.content) });

    if (copied) {
      options.announce(cut ? texts.drawingCut({ label }) : texts.drawingCopied({ label }));
      return;
    }

    held.value = held.value === clip ? undefined : held.value;
    options.notify(texts.drawingCopyFailed);
  };

  const cornerIn = (sizes: LineSizes): DrawingMark => {
    const selected = options.selected();
    const active = options.active();

    if (selected !== undefined) {
      return asideOf(selected.span.from, sizes);
    }
    return active === undefined ? FIRST_MARK : { row: active.row, col: active.col, dx: 0, dy: 0 };
  };

  const placed = (
    sheet: Sheet,
    clip: DrawingCopy,
    origin: Standing | undefined,
  ): readonly [id: string, steps: readonly (WorkbookStep | undefined)[]] => {
    const { layout } = sheet;
    const drawing = origin?.drawing ?? clip.drawing;
    const sizes = lineSizesOf(sheet);
    const size = origin === undefined ? clip.size : sizeOf(origin.sheet, drawing);
    const anchor = anchorAt(drawing.anchor, cornerIn(sizes), size, sizes);

    if (clip.cut && origin?.sheet.key === sheet.key) {
      return [drawing.id, [layoutStepOf(sheet, placeDrawing(layout, drawing.id, anchor))]];
    }

    const id = freshDrawingId(layout);
    const { name, alt } = drawing;

    const added = insertDrawing(layout, {
      id,
      name,
      alt,
      anchor,
      content: contentCopy(drawing.content),
    });

    const gone =
      clip.cut && origin !== undefined
        ? layoutStepOf(origin.sheet, removeDrawing(origin.sheet.layout, drawing.id))
        : undefined;

    return [id, [layoutStepOf(sheet, added), gone]];
  };

  const put = (sheet: Sheet, clip: DrawingCopy, origin: Standing | undefined): void => {
    const [id, planned] = placed(sheet, clip, origin);
    const steps = planned.filter((step) => step !== undefined);

    if (steps.length > 0 && !options.editing.apply(steps)) {
      return;
    }

    const drawing = sheet.layout.drawings.find((each) => each.id === id);

    if (drawing === undefined) {
      return;
    }

    held.value = clip.cut
      ? { ...clip, drawing, origins: [{ sheet: sheet.key, id }, ...clip.origins], cut: false }
      : clip;

    options.select(id, clip.text);
  };

  const paste = (text: string): boolean => {
    const clip = held.value;
    const sheet = options.sheet();

    if (clip === undefined || sheet === undefined || !sameClipText(text, clip.text)) {
      return false;
    }

    const origin = standingOf(clip);

    if (origin === undefined && clip.drawing.content.kind === DrawingKind.Chart) {
      options.notify(options.messages().copiedChartGone);
      return true;
    }

    put(sheet, clip, origin);
    return true;
  };

  return {
    cutId,
    copy: (shown) => {
      void hold(shown, false);
    },
    cut: (shown) => {
      void hold(shown, true);
    },
    paste,
    release: () => {
      const clip = held.value;

      if (clip?.cut !== true) {
        return;
      }

      held.value = { ...clip, cut: false };
    },
    forget: () => {
      held.value = undefined;
    },
  };
};
