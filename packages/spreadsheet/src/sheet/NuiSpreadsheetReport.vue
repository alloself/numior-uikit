<template>
  <span class="nui-spreadsheet__report-live" role="status">{{ spoken }}</span>
  <span v-if="shown" class="nui-spreadsheet__report">
    <NuiPopover
      v-model:open="open"
      placement="bottom-start"
      role="group"
      :aria-labelledby="titleId"
    >
      <template #trigger="{ attrs }">
        <NuiButton v-bind="attrs" size="xs" variant="soft" tone="info" :icon="INFO_ICON">
          {{ badge }}
        </NuiButton>
      </template>
      <div class="nui-spreadsheet__report-panel">
        <p :id="titleId" class="nui-spreadsheet__report-title">{{ title }}</p>
        <p v-if="staleNote" class="nui-spreadsheet__report-stale">{{ staleText }}</p>
        <ul v-if="lines.length > 0" class="nui-spreadsheet__report-list">
          <li v-for="line in lines" :key="line.key">{{ line.text }}</li>
        </ul>
        <div v-if="staleShown" class="nui-spreadsheet__report-actions">
          <NuiButton size="sm" variant="outline" tone="neutral" @click="onRecalculate">
            {{ messages.reportRecalc }}
          </NuiButton>
        </div>
      </div>
    </NuiPopover>
  </span>
</template>

<script setup lang="ts">
import { Info } from '@lucide/vue';
import { NuiButton, NuiPopover } from '@numior/vue';
import { computed, markRaw, ref, useId, watch } from 'vue';
import type { XlsxLimitation } from '../xlsx/read/read.types';
import type { NuiSpreadsheetMessages } from './spreadsheet.messages';
import type { ReportLine, SheetReportProps } from './sheet.types';

const INFO_ICON = markRaw(Info);

const detailOf = (item: XlsxLimitation, texts: NuiSpreadsheetMessages): string => {
  const subject = [
    item.count > 1 ? texts.reportCount({ count: item.count }) : '',
    item.names.join(', '),
  ]
    .filter((part) => part !== '')
    .join(' ');

  const place = item.sheets.length > 0 ? texts.reportSheets({ sheets: item.sheets }) : '';

  return subject === '' || place === '' ? `${subject}${place}` : `${subject} (${place})`;
};

const lineOf = (item: XlsxLimitation, texts: NuiSpreadsheetMessages): ReportLine => {
  const detail = detailOf(item, texts);
  const text = texts.limitation({ code: item.code });

  return { key: item.code, text: detail === '' ? text : `${text}: ${detail}` };
};

const { report, messages, recalculated } = defineProps<SheetReportProps>();

const emit = defineEmits<{
  recalculate: [];
}>();

const titleId = useId();

const open = ref(false);

const lines = computed((): ReportLine[] =>
  (report?.items ?? []).map((item) => lineOf(item, messages)),
);

const staleShown = computed(() => !recalculated && (report?.staleFormulas ?? 0) > 0);

const staleText = computed(() => messages.reportStale({ count: report?.staleFormulas ?? 0 }));

const title = computed(() => (lines.value.length > 0 ? messages.reportPartial : staleText.value));

const staleNote = computed(() => staleShown.value && title.value !== staleText.value);

const badge = computed(() =>
  lines.value.length > 0
    ? messages.reportLimits({ count: lines.value.length })
    : messages.reportFileValues,
);

const shown = computed(() => staleShown.value || lines.value.length > 0);

const spoken = computed(() => (shown.value ? title.value : ''));

const onRecalculate = (): void => {
  open.value = false;
  emit('recalculate');
};

watch(
  () => report,
  () => {
    open.value = false;
  },
);
</script>
