import {
  ChartArea,
  ChartBar,
  ChartCandlestick,
  ChartColumn,
  ChartLine,
  ChartNoAxesCombined,
  ChartPie,
  ChartScatter,
  Bubbles,
  Donut,
  Hexagon,
} from '@lucide/vue';
import { markRaw } from 'vue';
import { SheetChartForm } from '../../core';
import type { NuiSpreadsheetMessages } from '../spreadsheet.messages';

interface ChartChoice {
  readonly form: SheetChartForm;
  readonly icon: object;
  readonly label: (messages: NuiSpreadsheetMessages) => string;
}

export const CHART_INSERT_ICON = markRaw(ChartColumn);

export const CHART_CHOICES: readonly ChartChoice[] = [
  { form: SheetChartForm.Column, icon: CHART_INSERT_ICON, label: (texts) => texts.chartColumn },
  { form: SheetChartForm.Bar, icon: markRaw(ChartBar), label: (texts) => texts.chartBar },
  {
    form: SheetChartForm.Combo,
    icon: markRaw(ChartNoAxesCombined),
    label: (texts) => texts.chartCombo,
  },
  { form: SheetChartForm.Line, icon: markRaw(ChartLine), label: (texts) => texts.chartLine },
  { form: SheetChartForm.Area, icon: markRaw(ChartArea), label: (texts) => texts.chartArea },
  { form: SheetChartForm.Pie, icon: markRaw(ChartPie), label: (texts) => texts.chartPie },
  { form: SheetChartForm.Doughnut, icon: markRaw(Donut), label: (texts) => texts.chartDoughnut },
  {
    form: SheetChartForm.Scatter,
    icon: markRaw(ChartScatter),
    label: (texts) => texts.chartScatter,
  },
  { form: SheetChartForm.Bubble, icon: markRaw(Bubbles), label: (texts) => texts.chartBubble },
  { form: SheetChartForm.Radar, icon: markRaw(Hexagon), label: (texts) => texts.chartRadar },
  {
    form: SheetChartForm.Stock,
    icon: markRaw(ChartCandlestick),
    label: (texts) => texts.chartStock,
  },
];

export const chartRefusal = (messages: NuiSpreadsheetMessages, form: SheetChartForm): string => {
  switch (form) {
    case SheetChartForm.Combo:
    case SheetChartForm.Bubble:
      return messages.chartNeedsPair;
    case SheetChartForm.Stock:
      return messages.chartNeedsPrices;
    default:
      return messages.chartNoData;
  }
};
