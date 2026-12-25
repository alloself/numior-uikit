import { isEqual, sortBy } from 'lodash-es';
import {
  SheetChartKind,
  SheetChartMark,
  SheetChartSeriesAxis,
  SheetChartStacking,
  type SheetChart,
  type SheetChartSeries,
} from '../../core/drawings/drawing.types';

export interface PlottedSeries extends SheetChartSeries {
  readonly order: number;
}

export interface PlotGroup {
  readonly kind: SheetChartKind | undefined;
  readonly stacking: SheetChartStacking;
  readonly axes: string;
  readonly labelled: boolean;
  readonly series: readonly PlottedSeries[];
}

export type PlottedChart = Pick<SheetChart, 'kind' | 'stacking' | 'series'>;

const MOST_AXES = 2;

const MARKS: Readonly<Partial<Record<SheetChartKind, SheetChartMark>>> = {
  [SheetChartKind.Column]: SheetChartMark.Column,
  [SheetChartKind.Line]: SheetChartMark.Line,
  [SheetChartKind.Area]: SheetChartMark.Area,
};

const markOf = ({ kind }: PlotGroup): SheetChartMark | undefined =>
  kind === undefined ? undefined : MARKS[kind];

const isAlone = ({ series }: PlotGroup): boolean => series.length < 2;

const stackingOf = (group: PlotGroup): SheetChartStacking =>
  group.stacking === SheetChartStacking.Stacked && isAlone(group)
    ? SheetChartStacking.None
    : group.stacking;

const stacksWith = (group: PlotGroup, lead: PlotGroup): boolean => {
  const own = stackingOf(group);
  const shared = stackingOf(lead);

  if (group.kind !== lead.kind) {
    return own === SheetChartStacking.None;
  }
  return (
    own === shared ||
    (shared === SheetChartStacking.Stacked &&
      own === SheetChartStacking.None &&
      isAlone(group) &&
      group.axes !== lead.axes)
  );
};

const inOrder = (series: readonly PlottedSeries[]): SheetChartSeries[] =>
  sortBy(series, (entry) => entry.order).map(({ order: _order, ...entry }) => entry);

const categoriesOf = ({ series }: PlotGroup): SheetChartSeries['categories'] =>
  sortBy(series, (entry) => entry.order)[0]?.categories;

const losesLabels = (group: PlotGroup, first: PlotGroup): boolean => {
  const own = categoriesOf(group);

  return (
    group.labelled &&
    group.axes !== first.axes &&
    own !== undefined &&
    !isEqual(own, categoriesOf(first))
  );
};

const joins = (group: PlotGroup, lead: PlotGroup): boolean =>
  group === lead
    ? lead.kind === SheetChartKind.Stock || markOf(lead) !== undefined
    : markOf(group) !== undefined && stacksWith(group, lead);

const leadOf = (groups: readonly PlotGroup[]): PlotGroup | undefined =>
  groups.find((group) => group.kind === SheetChartKind.Stock) ??
  groups.find((group) => stackingOf(group) !== SheetChartStacking.None) ??
  groups[0];

const mixedChart = (groups: readonly PlotGroup[]): PlottedChart | undefined => {
  const [first] = groups;
  const lead = leadOf(groups);
  const axes = [...new Set(groups.map((group) => group.axes))];

  if (
    first === undefined ||
    lead?.kind === undefined ||
    axes.length > MOST_AXES ||
    !groups.every((group) => joins(group, lead) && !losesLabels(group, first))
  ) {
    return undefined;
  }

  return {
    kind: lead.kind,
    stacking: stackingOf(lead),
    series: inOrder(
      groups.flatMap((group) =>
        group.series.map((entry) => ({
          ...entry,
          mark: group.kind === lead.kind ? undefined : markOf(group),
          axis: group.axes === first.axes ? undefined : SheetChartSeriesAxis.Secondary,
        })),
      ),
    ),
  };
};

export const plottedChart = (groups: readonly PlotGroup[]): PlottedChart | undefined => {
  const [only] = groups;

  if (only === undefined || groups.length > 1) {
    return mixedChart(groups);
  }
  return only.kind === undefined
    ? undefined
    : { kind: only.kind, stacking: only.stacking, series: inOrder(only.series) };
};
