<template>
  <div ref="panel" class="nui-spreadsheet-chart-settings">
    <div class="nui-spreadsheet-chart-settings__header">
      <h2 :id="titleId" class="nui-spreadsheet-chart-settings__title">{{ texts.chartSettings }}</h2>
      <NuiButton
        variant="ghost"
        tone="neutral"
        size="xs"
        icon-only
        :aria-label="texts.chartSettingsClose"
        @click="emit('close')"
      >
        <NuiIcon icon="x" />
      </NuiButton>
    </div>
    <NuiSelect
      :model-value="form"
      :options="forms"
      :label="texts.chartKind"
      size="sm"
      @update:model-value="setForm"
    />
    <NuiSelect
      v-for="{ role, lane } in roles"
      :key="role"
      :model-value="lane ?? NO_LANE"
      :options="isFreeRole(role) ? freeLaneOptions : laneOptions"
      :label="roleLabels[role]"
      size="sm"
      @update:model-value="setRole(role, $event)"
    />
    <NuiSelect
      v-for="(look, index) in looks"
      :key="index"
      :model-value="look.value"
      :options="lookOptions"
      :label="look.label"
      size="sm"
      @update:model-value="setLook(index, $event)"
    />
    <NuiInput v-model.lazy="title" :label="texts.chartTitleField" size="sm" autocomplete="off" />
    <NuiSwitch
      v-if="hasLegend"
      :model-value="chart.legend"
      :label="texts.chartLegend"
      size="sm"
      @update:model-value="setLegend"
    />
    <NuiSelect
      v-if="stacks"
      :model-value="chart.stacking"
      :options="stackings"
      :label="texts.chartStacking"
      size="sm"
      @update:model-value="setStacking"
    />
    <NuiSwitch
      v-if="bridges"
      :model-value="chart.gaps === SheetChartGaps.Connect"
      :label="texts.chartConnectGaps"
      size="sm"
      @update:model-value="setGaps"
    />
  </div>
</template>

<script setup lang="ts">
import { NuiButton, NuiIcon, NuiInput, NuiSelect, NuiSwitch, type NuiOption } from '@numior/vue';
import { computed, useTemplateRef } from 'vue';
import {
  SheetChartForm,
  SheetChartGaps,
  SheetChartKind,
  SheetChartMark,
  SheetChartRole,
  SheetChartSeriesAxis,
  SheetChartStacking,
  chartFormOf,
  isFreeRole,
  type SheetChart,
} from '../../core';
import { CHART_CHOICES } from './chart-choices';
import type { ChartSettingsPanelProps } from './drawings.types';

interface ChartLook {
  readonly value: string;
  readonly mark: SheetChartMark;
  readonly axis: SheetChartSeriesAxis | undefined;
}

const STACKED_KINDS: ReadonlySet<SheetChartKind> = new Set([
  SheetChartKind.Column,
  SheetChartKind.Bar,
  SheetChartKind.Line,
  SheetChartKind.Area,
]);

const NO_LANE = -1;

const OWN_MARKS: Readonly<Partial<Record<SheetChartKind, SheetChartMark>>> = {
  [SheetChartKind.Line]: SheetChartMark.Line,
  [SheetChartKind.Area]: SheetChartMark.Area,
};

const lookOf = (mark: SheetChartMark, axis: SheetChartSeriesAxis | undefined): string =>
  `${mark}-${axis ?? SheetChartSeriesAxis.Primary}`;

const LOOKS: readonly ChartLook[] = Object.values(SheetChartMark).flatMap((mark) =>
  [undefined, SheetChartSeriesAxis.Secondary].map((axis) => ({
    value: lookOf(mark, axis),
    mark,
    axis,
  })),
);

const ROUND_KINDS: ReadonlySet<SheetChartKind> = new Set([
  SheetChartKind.Pie,
  SheetChartKind.Doughnut,
]);

const { chart, names, roles, lanes, titleId, texts } = defineProps<ChartSettingsPanelProps>();

const emit = defineEmits<{
  change: [chart: SheetChart];
  reshape: [form: SheetChartForm];
  assign: [role: SheetChartRole, lane: number | undefined];
  close: [];
}>();

const panel = useTemplateRef<HTMLElement>('panel');

const change = (patch: Partial<SheetChart>): void => {
  emit('change', { ...chart, ...patch });
};

const form = computed(() => chartFormOf(chart));

const forms = computed((): NuiOption<SheetChartForm>[] =>
  CHART_CHOICES.map((choice) => ({ value: choice.form, label: choice.label(texts) })),
);

const roleLabels = computed((): Readonly<Record<SheetChartRole, string>> => ({
  [SheetChartRole.X]: texts.chartRoleX,
  [SheetChartRole.Y]: texts.chartRoleY,
  [SheetChartRole.Size]: texts.chartRoleSize,
  [SheetChartRole.Open]: texts.chartRoleOpen,
  [SheetChartRole.High]: texts.chartRoleHigh,
  [SheetChartRole.Low]: texts.chartRoleLow,
  [SheetChartRole.Close]: texts.chartRoleClose,
  [SheetChartRole.Volume]: texts.chartRoleVolume,
}));

const laneOptions = computed((): NuiOption<number>[] =>
  lanes.map(({ lane, label }) => ({ value: lane, label })),
);

const freeLaneOptions = computed((): NuiOption<number>[] => [
  { value: NO_LANE, label: texts.chartRoleNone },
  ...laneOptions.value,
]);

const markLabels = computed((): Readonly<Record<SheetChartMark, string>> => ({
  [SheetChartMark.Column]: texts.chartLookColumn,
  [SheetChartMark.Line]: texts.chartLookLine,
  [SheetChartMark.Area]: texts.chartLookArea,
}));

const lookOptions = computed((): NuiOption<string>[] =>
  LOOKS.map(({ value, mark, axis }) => {
    const look = markLabels.value[mark];

    return {
      value,
      label: axis === SheetChartSeriesAxis.Secondary ? texts.chartSecondScale({ look }) : look,
    };
  }),
);

const looks = computed(() =>
  form.value === SheetChartForm.Combo
    ? chart.series.map(({ mark, axis }, index) => ({
        value: lookOf(mark ?? OWN_MARKS[chart.kind] ?? SheetChartMark.Column, axis),
        label: names[index] ?? '',
      }))
    : [],
);

const stackings = computed((): NuiOption<SheetChartStacking>[] => [
  { value: SheetChartStacking.None, label: texts.chartStackingNone },
  { value: SheetChartStacking.Stacked, label: texts.chartStackingStacked },
  { value: SheetChartStacking.Percent, label: texts.chartStackingPercent },
]);

const title = computed({
  get: () => chart.title ?? '',
  set: (text: string) => {
    const trimmed = text.trim();

    change({ title: trimmed === '' ? undefined : trimmed });
  },
});

const hasLegend = computed(
  () =>
    ROUND_KINDS.has(chart.kind) || (chart.kind !== SheetChartKind.Stock && chart.series.length > 1),
);

const stacks = computed(() => STACKED_KINDS.has(chart.kind));

const bridges = computed(
  () =>
    chart.kind === SheetChartKind.Line ||
    chart.series.some(({ mark }) => mark === SheetChartMark.Line),
);

const setForm = (next: SheetChartForm | null): void => {
  if (next === null || next === form.value) {
    return;
  }

  emit('reshape', next);
};

const setRole = (role: SheetChartRole, lane: number | null): void => {
  if (lane === null) {
    return;
  }

  emit('assign', role, lane === NO_LANE ? undefined : lane);
};

const setLook = (index: number, value: string | null): void => {
  const look = LOOKS.find((entry) => entry.value === value);

  if (look === undefined) {
    return;
  }

  change({
    series: chart.series.map((entry, at) =>
      at === index ? { ...entry, mark: look.mark, axis: look.axis } : entry,
    ),
  });
};

const setLegend = (legend: boolean): void => {
  change({ legend });
};

const setStacking = (stacking: SheetChartStacking | null): void => {
  if (stacking === null) {
    return;
  }

  change({ stacking });
};

const setGaps = (connect: boolean): void => {
  change({ gaps: connect ? SheetChartGaps.Connect : SheetChartGaps.Break });
};

const focusStart = (): void => {
  panel.value?.querySelector<HTMLElement>('[role="combobox"]')?.focus();
};

defineExpose({ focusStart });
</script>
