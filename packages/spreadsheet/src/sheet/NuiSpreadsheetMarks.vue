<template>
  <span
    v-for="frame in shownClips"
    :key="frame.key"
    class="nui-spreadsheet__clip"
    :style="tableRectStyle(frame.rect)"
  >
    <span
      v-for="edge in CLIP_EDGES"
      :key="edge"
      class="nui-spreadsheet__clip-edge"
      :class="`nui-spreadsheet__clip-edge--${edge}`"
    ></span>
  </span>
  <span
    v-for="frame in shownLit"
    :key="frame.key"
    class="nui-spreadsheet__lit"
    :style="tableRectStyle(frame.rect)"
  ></span>
  <span
    v-if="clearingRect"
    class="nui-spreadsheet__fill-clear"
    :style="tableRectStyle(clearingRect)"
  ></span>
  <span
    v-if="previewRect"
    class="nui-spreadsheet__fill-preview"
    :style="tableRectStyle(previewRect)"
  ></span>
  <span
    v-if="handleRect"
    class="nui-spreadsheet__fill"
    :class="{
      'nui-spreadsheet__fill--frozen-row': handleEdge.row,
      'nui-spreadsheet__fill--frozen-col': handleEdge.col,
      'nui-spreadsheet__fill--away': handleAway,
    }"
    :style="tableRectStyle(handleRect)"
  >
    <span
      class="nui-spreadsheet__fill-grip"
      aria-hidden="true"
      :ref="press((event) => emit('grip', event))"
      @dblclick="emit('fill')"
    ></span>
  </span>
</template>

<script setup lang="ts">
import { tableRectStyle } from '@numior/table';
import { computed } from 'vue';
import { useSheetPress } from './sheet-presses';
import type { SheetClipFrame, SheetMarksProps, ShownClip } from './sheet.types';

const CLIP_EDGES = ['top', 'right', 'bottom', 'left'] as const;

const {
  rectOf,
  handle,
  handleAway = false,
  preview,
  clearing,
  clips,
  lit,
  frozenRows = 0,
  frozenCols = 0,
} = defineProps<SheetMarksProps>();

const emit = defineEmits<{
  grip: [event: PointerEvent];
  fill: [];
}>();

const press = useSheetPress();

const handleRect = computed(() => (handle === undefined ? undefined : rectOf(handle)));

const handleEdge = computed(() => ({
  row:
    handle !== undefined &&
    frozenRows > 0 &&
    Math.max(handle.from.row, handle.to.row) === frozenRows - 1,
  col:
    handle !== undefined &&
    frozenCols > 0 &&
    Math.max(handle.from.col, handle.to.col) === frozenCols - 1,
}));

const previewRect = computed(() => (preview === undefined ? undefined : rectOf(preview)));

const clearingRect = computed(() => (clearing === undefined ? undefined : rectOf(clearing)));

const shownOf = (frames: readonly SheetClipFrame[]): ShownClip[] =>
  frames.reduce<ShownClip[]>((shown, frame) => {
    const rect = rectOf(frame.range);

    if (rect !== undefined) {
      shown.push({ key: frame.key, rect });
    }
    return shown;
  }, []);

const shownClips = computed(() => shownOf(clips));

const shownLit = computed(() => shownOf(lit));
</script>
