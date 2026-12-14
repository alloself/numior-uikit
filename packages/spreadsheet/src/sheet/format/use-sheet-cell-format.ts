import { Baseline } from '@lucide/vue';
import { useHotkey, useMessages } from '@numior/primitives';
import type { NuiMenuEntry } from '@numior/vue';
import { computed, markRaw } from 'vue';
import {
  StyleChangeKind,
  TextMark,
  cellLookAt,
  restyleSteps,
  type CellLook,
  type StyleChange,
} from '../../core';
import { inField, inGrid } from '../sheet-keys';
import { spreadsheetCellFormatMessages } from './cell-format.messages';
import type { SheetCellFormat, SheetCellFormatOptions } from './cell-format.types';

const FORMAT_ICON = markRaw(Baseline);

const OPEN_SHORTCUT = 'mod+1';

const MARK_KEYS: readonly (readonly [combo: string, mark: TextMark])[] = [
  ['mod+b', TextMark.Bold],
  ['mod+i', TextMark.Italic],
  ['mod+u', TextMark.Underline],
  ['mod+5', TextMark.Strike],
];

const inGridOnly = (event: KeyboardEvent): boolean =>
  inGrid(event.target) && !inField(event.target);

export const useSheetCellFormat = (options: SheetCellFormatOptions): SheetCellFormat => {
  const texts = useMessages(spreadsheetCellFormatMessages);

  const look = computed((): CellLook | undefined =>
    options.editing.revision.read(() => {
      const sheet = options.sheet();
      const chosen = options.selection.current.value;

      return sheet === undefined || chosen === undefined
        ? undefined
        : cellLookAt(options.book(), sheet, chosen.active);
    }),
  );

  const apply = (change: StyleChange): boolean => {
    const sheet = options.sheet();
    const chosen = options.selection.current.value;

    if (sheet === undefined || chosen === undefined || options.readonly()) {
      return false;
    }

    const steps = restyleSteps(options.book(), sheet, chosen.ranges, change);

    return steps.length > 0 && options.editing.apply(steps);
  };

  const toggle = (mark: TextMark): boolean => {
    const current = look.value;

    if (current === undefined) {
      return false;
    }

    const on = !current[mark];

    if (!apply({ kind: StyleChangeKind.Mark, mark, on })) {
      return false;
    }

    options.announce(texts.value.markApplied({ mark, on }));
    return true;
  };

  const hotkeys = { target: options.root, inEditable: false };

  useHotkey(
    OPEN_SHORTCUT,
    (event) => {
      if (!inGridOnly(event) || options.readonly()) {
        return;
      }

      options.open();
    },
    hotkeys,
  );

  for (const [combo, mark] of MARK_KEYS) {
    useHotkey(
      combo,
      (event) => {
        if (!inGridOnly(event)) {
          return;
        }

        toggle(mark);
      },
      hotkeys,
    );
  }

  const tools = (): readonly NuiMenuEntry[] =>
    options.readonly()
      ? []
      : [
          {
            key: 'format',
            label: texts.value.openFormat,
            icon: FORMAT_ICON,
            shortcut: OPEN_SHORTCUT,
            onSelect: options.open,
          },
        ];

  return { look, apply, toggle, tools };
};
