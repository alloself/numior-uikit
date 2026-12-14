<template>
  <div ref="panel" class="nui-spreadsheet-format" @keydown="onKeydown">
    <div class="nui-spreadsheet-format__header">
      <h2 :id="titleId" class="nui-spreadsheet-format__title">{{ texts.title }}</h2>
      <NuiButton
        ref="closeButton"
        variant="ghost"
        tone="neutral"
        size="xs"
        icon-only
        :aria-label="texts.close"
        @click="emit('close')"
      >
        <NuiIcon icon="x" />
      </NuiButton>
    </div>
    <div class="nui-spreadsheet-format__row">
      <span class="nui-spreadsheet-format__label" aria-hidden="true">{{ texts.fontStyle }}</span>
      <NuiToggleGroup
        :values="marks"
        :items="markItems"
        :label="texts.fontStyle"
        multiple
        icon-only
        size="sm"
        @update:values="setMarks"
      />
    </div>
    <div class="nui-spreadsheet-format__row">
      <span class="nui-spreadsheet-format__label" aria-hidden="true">{{ texts.alignment }}</span>
      <NuiToggleGroup
        :model-value="look.align ?? null"
        :items="alignItems"
        :label="texts.alignment"
        icon-only
        size="sm"
        @update:model-value="setAlign"
      />
    </div>
    <div class="nui-spreadsheet-format__colors">
      <NuiSpreadsheetSwatches
        :model-value="look.color"
        :theme="theme"
        :label="texts.textColor"
        :texts="swatchTexts"
        clearable
        @update:model-value="emit('change', { kind: StyleChangeKind.Color, color: $event })"
      />
      <NuiSpreadsheetSwatches
        :model-value="look.fill"
        :theme="theme"
        :label="texts.fill"
        :texts="swatchTexts"
        clearable
        @update:model-value="emit('change', { kind: StyleChangeKind.Fill, color: $event })"
      />
    </div>
    <NuiSelect
      :model-value="choice"
      :options="choices"
      :label="texts.numberFormat"
      :placeholder="texts.customFormat({ code: look.format })"
      size="sm"
      @update:model-value="setChoice"
    />
  </div>
</template>

<script setup lang="ts">
import {
  Bold,
  Italic,
  Strikethrough,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignStart,
  Underline,
} from '@lucide/vue';
import { Key, isComposing, useMessages } from '@numior/primitives';
import {
  NuiButton,
  NuiIcon,
  NuiSelect,
  NuiToggleGroup,
  type NuiOption,
  type NuiToggleItem,
} from '@numior/vue';
import { computed, markRaw, useTemplateRef } from 'vue';
import {
  FormatCode,
  HorizontalAlign,
  StyleChangeKind,
  TextMark,
  builtinFormat,
  type StyleChange,
} from '../../core';
import NuiSpreadsheetSwatches from '../rules/NuiSpreadsheetSwatches.vue';
import { spreadsheetRuleEditorMessages } from '../rules/rule-editor.messages';
import { spreadsheetCellFormatMessages } from './cell-format.messages';
import { NumberFormatChoice, type CellFormatPanelProps } from './cell-format.types';

const MARK_ICONS = {
  [TextMark.Bold]: markRaw(Bold),
  [TextMark.Italic]: markRaw(Italic),
  [TextMark.Underline]: markRaw(Underline),
  [TextMark.Strike]: markRaw(Strikethrough),
};

const ALIGN_ICONS = {
  [HorizontalAlign.Left]: markRaw(TextAlignStart),
  [HorizontalAlign.Center]: markRaw(TextAlignCenter),
  [HorizontalAlign.Right]: markRaw(TextAlignEnd),
};

const BUILTIN_IDS: Readonly<Record<NumberFormatChoice, number>> = {
  [NumberFormatChoice.General]: 0,
  [NumberFormatChoice.Number]: 4,
  [NumberFormatChoice.Currency]: 7,
  [NumberFormatChoice.Percent]: 10,
  [NumberFormatChoice.Date]: 14,
  [NumberFormatChoice.Time]: 21,
  [NumberFormatChoice.Scientific]: 11,
  [NumberFormatChoice.Text]: 49,
};

const { look, theme, locale, titleId } = defineProps<CellFormatPanelProps>();

const emit = defineEmits<{
  change: [change: StyleChange];
  close: [];
}>();

const panel = useTemplateRef<HTMLElement>('panel');

const closeButton = useTemplateRef<{ $el: HTMLElement }>('closeButton');

const texts = useMessages(spreadsheetCellFormatMessages);

const swatchTexts = useMessages(spreadsheetRuleEditorMessages);

const markItems = computed((): NuiToggleItem<TextMark>[] =>
  Object.values(TextMark).map((mark) => ({
    value: mark,
    label: texts.value.mark({ mark }),
    icon: MARK_ICONS[mark],
  })),
);

const marks = computed((): TextMark[] => Object.values(TextMark).filter((mark) => look[mark]));

const alignItems = computed((): NuiToggleItem<HorizontalAlign>[] =>
  Object.values(HorizontalAlign).map((align) => ({
    value: align,
    label: texts.value.align({ align }),
    icon: ALIGN_ICONS[align],
  })),
);

const codeOf = (choice: NumberFormatChoice): string =>
  builtinFormat(BUILTIN_IDS[choice], locale.numbers) ?? FormatCode.General;

const choices = computed((): NuiOption<NumberFormatChoice>[] =>
  Object.values(NumberFormatChoice).map((value) => ({
    value,
    label: texts.value.formatChoice({ choice: value }),
  })),
);

const choice = computed(
  (): NumberFormatChoice | null =>
    Object.values(NumberFormatChoice).find((each) => codeOf(each) === look.format) ?? null,
);

const setMarks = (next: TextMark[]): void => {
  const changed = Object.values(TextMark).find((mark) => next.includes(mark) !== look[mark]);

  if (changed === undefined) {
    return;
  }

  emit('change', { kind: StyleChangeKind.Mark, mark: changed, on: next.includes(changed) });
};

const setAlign = (next: HorizontalAlign | null): void => {
  emit('change', { kind: StyleChangeKind.Align, align: next ?? undefined });
};

const setChoice = (next: NumberFormatChoice | null): void => {
  if (next === null) {
    return;
  }

  emit('change', { kind: StyleChangeKind.Format, code: codeOf(next) });
};

const popupOpen = (): boolean =>
  (panel.value?.querySelector('[aria-expanded="true"]') ?? null) !== null;

const onKeydown = (event: KeyboardEvent): void => {
  const busy = isComposing(event) || event.defaultPrevented || popupOpen();

  if (event.key !== Key.Escape || busy) {
    return;
  }

  event.preventDefault();
  emit('close');
};

const focusStart = (): void => {
  closeButton.value?.$el.focus();
};

defineExpose({ focusStart });
</script>
