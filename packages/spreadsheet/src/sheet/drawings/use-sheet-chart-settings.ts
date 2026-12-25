import { FloatingPlacement } from '@numior/primitives';
import { computed, shallowRef, watch } from 'vue';
import {
  DrawingKind,
  changeChart,
  chartInForm,
  chartRoles,
  columnName,
  withRole,
  type ChartRoles,
  type SheetChart,
  type SheetChartForm,
  type SheetChartRole,
} from '../../core';
import { cellText } from '../sheet-cells';
import { applyLayout } from '../sheet-layout-step';
import { NuiSpreadsheetRefusalReason } from '../sheet.types';
import { useSheetPopover } from '../use-sheet-popover';
import { chartRefusal } from './chart-choices';
import {
  ShownDrawingKind,
  type ChartLaneChoice,
  type ChartRoleChoice,
  type ChartSettings,
  type ChartSettingsOptions,
} from './drawings.types';

const SELECTED_FRAME = '.nui-spreadsheet__drawing-frame--selected';

const SELECTED_TOOLS = `${SELECTED_FRAME} .nui-spreadsheet__drawing-tools`;

const PANEL_ROOM = 320;

const roomBeside = (frame: Element): boolean => {
  const { left, right } = frame.getBoundingClientRect();

  return Math.max(left, window.innerWidth - right) >= PANEL_ROOM;
};

export const useSheetChartSettings = (options: ChartSettingsOptions): ChartSettings => {
  const popover = useSheetPopover({
    focusStart: options.focusPanel,
    closed: () => undefined,
    back: options.back,
  });

  const chart = computed((): SheetChart | undefined => {
    const content = options.selected()?.drawing.content;

    return content?.kind === DrawingKind.Chart ? content.chart : undefined;
  });

  const names = computed((): readonly string[] => {
    const shown = options.selected();

    return shown?.kind === ShownDrawingKind.Chart
      ? shown.spec.series.map((series) => series.name)
      : [];
  });

  const data = computed((): ChartRoles | undefined => {
    const sheet = options.sheet();
    const content = popover.shown.value ? options.selected()?.drawing.content : undefined;

    return sheet === undefined || content?.kind !== DrawingKind.Chart
      ? undefined
      : chartRoles(options.book(), sheet, content.chart);
  });

  const roles = computed((): readonly ChartRoleChoice[] => {
    const found = data.value;

    return found === undefined
      ? []
      : found.roles.map((role) => ({ role, lane: found.picks.get(role) }));
  });

  const headingOf = (
    { sheet, frame: { byRow, heading } }: Pick<ChartRoles, 'frame' | 'sheet'>,
    lane: number,
  ): string => {
    if (heading === undefined) {
      return '';
    }

    const [row, col] = byRow ? [lane, heading] : [heading, lane];

    return cellText(options.book(), sheet, row, col, options.locale());
  };

  const laneLabel = (found: ChartRoles, lane: number): string => {
    const texts = options.messages();

    const place = found.frame.byRow
      ? texts.chartDataRow({ name: String(lane + 1) })
      : texts.chartDataColumn({ name: columnName(lane) });

    return headingOf(found, lane) || place;
  };

  const lanes = computed((): readonly ChartLaneChoice[] => {
    const found = data.value;

    return found === undefined
      ? []
      : found.lanes.map((lane) => ({ lane, label: laneLabel(found, lane) }));
  });

  const placement = shallowRef<FloatingPlacement>(FloatingPlacement.RightStart);

  const show = (): void => {
    const root = options.root.value;
    const frame = root?.querySelector(SELECTED_FRAME) ?? null;
    const beside = frame === null || roomBeside(frame);

    placement.value = beside ? FloatingPlacement.RightStart : FloatingPlacement.BottomEnd;
    popover.holdAnchor(beside ? frame : (root?.querySelector(SELECTED_TOOLS) ?? frame));
    popover.show();
  };

  const change = (next: SheetChart): void => {
    const sheet = options.sheet();
    const id = options.selected()?.drawing.id;

    if (sheet === undefined || id === undefined) {
      return;
    }

    applyLayout(options.editing, sheet, changeChart(sheet.layout, id, next));
  };

  const reshape = (form: SheetChartForm): void => {
    const sheet = options.sheet();
    const current = chart.value;

    if (sheet === undefined || current === undefined) {
      return;
    }

    const next = chartInForm(options.book(), sheet, current, form);

    if (next === undefined) {
      options.refuse(NuiSpreadsheetRefusalReason.ChartData, chartRefusal(options.messages(), form));

      return;
    }

    change(next);
  };

  const assign = (role: SheetChartRole, lane: number | undefined): void => {
    if (chart.value === undefined || data.value === undefined) {
      return;
    }

    change(withRole(chart.value, data.value, role, lane));
  };

  watch(chart, (shown) => {
    if (shown !== undefined) {
      return;
    }

    popover.setOpen(false);
  });

  return { popover, chart, names, roles, lanes, placement, show, change, reshape, assign };
};
