<template>
  <NuiPopover
    :open="popover.open.value"
    :anchor="popover.anchor.value"
    placement="bottom-start"
    size="auto"
    padding="none"
    fit
    role="dialog"
    :aria-labelledby="popover.titleId"
    @update:open="popover.setOpen"
    @toggle="popover.onToggle"
  >
    <NuiSpreadsheetCellFormat
      v-if="look !== undefined"
      ref="panel"
      :title-id="popover.titleId"
      :look="look"
      :theme="theme"
      :locale="locale"
      @change="format.apply"
      @close="popover.hide"
    />
  </NuiPopover>
</template>

<script setup lang="ts">
import { NuiPopover } from '@numior/vue';
import { computed, useTemplateRef } from 'vue';
import NuiSpreadsheetCellFormat from './NuiSpreadsheetCellFormat.vue';
import type { CellFormatPopoverProps } from './cell-format.types';

const { popover, format, theme, locale } = defineProps<CellFormatPopoverProps>();

const panel = useTemplateRef<{ focusStart(): void }>('panel');

const look = computed(() => (popover.shown.value ? format.look.value : undefined));

const focusStart = (): void => {
  panel.value?.focusStart();
};

defineExpose({ focusStart });
</script>
