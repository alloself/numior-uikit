import { clamp, sortBy } from 'lodash-es';
import {
  LARGEST_BUBBLE_SCALE,
  SheetChartBubbleMeasure,
  SheetChartGaps,
  SheetChartKind,
  SheetChartMark,
  SheetChartQuote,
  SheetChartStacking,
  type SheetChart,
  type SheetChartBubbles,
} from '../../core/drawings/drawing.types';
import type { FormulaNode } from '../../core/formula/formula.types';
import { OoxmlAttribute, OoxmlElement } from '../ooxml.types';
import type { XmlAttribute, XmlName } from '../xml/xml.types';
import type { ZipArchive } from '../zip/zip.types';
import { plottedChart, type PlotGroup, type PlottedSeries } from './chart-groups';
import { XlsxPartError, attributeOf, numberOf, readPart, type PartOptions } from './ooxml';
import { parseFileFormula } from './file-formula';

export type ChartReading =
  | { readonly ok: true; readonly chart: SheetChart }
  | { readonly ok: false; readonly label: string };

type SeriesField = (typeof SeriesField)[keyof typeof SeriesField];

type Capture = (typeof Capture)[keyof typeof Capture];

interface SeriesDraft {
  name: FormulaNode | string | undefined;
  categories: FormulaNode | undefined;
  values: FormulaNode | undefined;
  sizes?: FormulaNode | undefined;
  order: number;
}

interface GroupDraft {
  readonly plot: string;
  readonly axes: string[];
  readonly series: SeriesDraft[];
  direction: string | undefined;
  style: string | undefined;
  grouping: string | undefined;
}

interface AxisDraft {
  id: string | undefined;
  hidden: boolean;
}

interface ChartDraft {
  readonly groups: GroupDraft[];
  readonly categoryAxes: AxisDraft[];
  hole: number | undefined;
  bubbleScale: number | undefined;
  bubbleMeasure: string | undefined;
  blanks: string | undefined;
  legend: boolean;
  title: string | undefined;
  titleDeleted: boolean;
}

const SeriesField = {
  Name: 'name',
  Categories: 'categories',
  Values: 'values',
  Sizes: 'sizes',
} as const;

const Capture = { Formula: 'formula', Value: 'value', Title: 'title' } as const;

const CHART = 'http://schemas.openxmlformats.org/drawingml/2006/chart';

const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/main';

const BAR_DIRECTION = 'bar';

const FILLED_RADAR = 'filled';

const SPAN_BLANKS = 'span';

const DEFAULT_HOLE = 50;

const DEFAULT_BUBBLE_SCALE = 100;

const BUBBLE_WIDTH = 'w';

const PLOTS: ReadonlyMap<string, SheetChartKind | undefined> = new Map([
  [OoxmlElement.BarChart, undefined],
  [OoxmlElement.LineChart, SheetChartKind.Line],
  [OoxmlElement.AreaChart, SheetChartKind.Area],
  [OoxmlElement.PieChart, SheetChartKind.Pie],
  [OoxmlElement.DoughnutChart, SheetChartKind.Doughnut],
  [OoxmlElement.ScatterChart, SheetChartKind.Scatter],
  [OoxmlElement.RadarChart, SheetChartKind.Radar],
  [OoxmlElement.BubbleChart, SheetChartKind.Bubble],
  [OoxmlElement.StockChart, SheetChartKind.Stock],
]);

const FOREIGN_PLOTS = new Set([
  'bar3DChart',
  'line3DChart',
  'area3DChart',
  'pie3DChart',
  'ofPieChart',
  'surfaceChart',
  'surface3DChart',
]);

const CATEGORY_AXES = new Set<string>([OoxmlElement.CatAx, OoxmlElement.DateAx]);

const { Open, High, Low, Close } = SheetChartQuote;

const QUOTES: ReadonlyMap<number, readonly SheetChartQuote[]> = new Map([
  [3, [High, Low, Close]],
  [4, [Open, High, Low, Close]],
]);

const SERIES_FIELDS: ReadonlyMap<string, SeriesField> = new Map([
  [OoxmlElement.Tx, SeriesField.Name],
  [OoxmlElement.Cat, SeriesField.Categories],
  [OoxmlElement.XVal, SeriesField.Categories],
  [OoxmlElement.Val, SeriesField.Values],
  [OoxmlElement.YVal, SeriesField.Values],
  [OoxmlElement.BubbleSize, SeriesField.Sizes],
]);

const STACKINGS: ReadonlyMap<string | undefined, SheetChartStacking> = new Map([
  ['stacked', SheetChartStacking.Stacked],
  ['percentStacked', SheetChartStacking.Percent],
]);

const TRUE_VALUES = new Set(['1', 'true']);

const DEFAULT_FLAG = '1';

const formulaOf = (text: string): FormulaNode | undefined => {
  const parsed = parseFileFormula(text.trim());

  return parsed.ok ? parsed.ast : undefined;
};

const kindOf = ({ plot, direction, series }: GroupDraft): SheetChartKind | undefined => {
  switch (plot) {
    case OoxmlElement.BarChart:
      return direction === BAR_DIRECTION ? SheetChartKind.Bar : SheetChartKind.Column;
    case OoxmlElement.StockChart:
      return QUOTES.has(series.length) ? SheetChartKind.Stock : undefined;
    default:
      return PLOTS.get(plot);
  }
};

const seriesOf = ({ plot, style, series }: GroupDraft): readonly PlottedSeries[] => {
  if (style === FILLED_RADAR) {
    return series.map((entry) => ({ ...entry, mark: SheetChartMark.Area }));
  }
  if (plot !== OoxmlElement.StockChart) {
    return series;
  }

  const quotes = QUOTES.get(series.length) ?? [];

  return sortBy(series, (entry) => entry.order).map((entry, index) => ({
    ...entry,
    quote: quotes[index],
  }));
};

const groupOf = (draft: GroupDraft, axes: readonly AxisDraft[]): PlotGroup => ({
  kind: kindOf(draft),
  stacking: STACKINGS.get(draft.grouping) ?? SheetChartStacking.None,
  axes: draft.axes.join(' '),
  labelled: axes.some(({ id, hidden }) => !hidden && id !== undefined && draft.axes.includes(id)),
  series: seriesOf(draft),
});

const labelOf = ([first, ...rest]: readonly GroupDraft[]): string => {
  if (first === undefined) {
    return 'chart';
  }
  return rest.length === 0 ? first.plot : 'combo';
};

const bubblesOf = (draft: ChartDraft): SheetChartBubbles => ({
  scale: clamp((draft.bubbleScale ?? DEFAULT_BUBBLE_SCALE) / 100, 0, LARGEST_BUBBLE_SCALE),
  by:
    draft.bubbleMeasure === BUBBLE_WIDTH
      ? SheetChartBubbleMeasure.Width
      : SheetChartBubbleMeasure.Area,
});

const chartOf = (draft: ChartDraft): ChartReading => {
  const plotted = plottedChart(draft.groups.map((group) => groupOf(group, draft.categoryAxes)));

  if (plotted === undefined) {
    return { ok: false, label: labelOf(draft.groups) };
  }

  return {
    ok: true,
    chart: {
      ...plotted,
      title: draft.titleDeleted ? undefined : draft.title,
      legend: draft.legend,
      gaps: draft.blanks === SPAN_BLANKS ? SheetChartGaps.Connect : SheetChartGaps.Break,
      hole:
        plotted.kind === SheetChartKind.Doughnut ? (draft.hole ?? DEFAULT_HOLE) / 100 : undefined,
      bubbles: plotted.kind === SheetChartKind.Bubble ? bubblesOf(draft) : undefined,
    },
  };
};

const valueOf = (attributes: readonly XmlAttribute[]): string | undefined =>
  attributeOf(attributes, OoxmlAttribute.Val);

const isTitleText = (name: XmlName): boolean =>
  name.uri === DRAWING && name.local === OoxmlElement.T;

const createChartDrafter = () => {
  const draft: ChartDraft = {
    groups: [],
    categoryAxes: [],
    hole: undefined,
    bubbleScale: undefined,
    bubbleMeasure: undefined,
    blanks: undefined,
    legend: false,
    title: undefined,
    titleDeleted: false,
  };

  let group: GroupDraft | undefined;
  let axis: AxisDraft | undefined;
  let series: SeriesDraft | undefined;
  let seriesField: SeriesField | undefined;
  let depth = 0;
  let inTitle = 0;
  let inPlotArea = 0;
  let capture: Capture | undefined;
  let text = '';

  const startCapture = (next: Capture): void => {
    capture = next;
    text = '';
  };

  const openSetting = (local: string, attributes: readonly XmlAttribute[]): boolean => {
    switch (local) {
      case OoxmlElement.AutoTitleDeleted:
        draft.titleDeleted = TRUE_VALUES.has(valueOf(attributes) ?? '');
        return true;
      case OoxmlElement.Legend:
        draft.legend = true;
        return true;
      case OoxmlElement.HoleSize:
        draft.hole = numberOf(valueOf(attributes)?.replace('%', ''), DEFAULT_HOLE);
        return true;
      case OoxmlElement.BubbleScale:
        draft.bubbleScale = numberOf(valueOf(attributes)?.replace('%', ''), DEFAULT_BUBBLE_SCALE);

        return true;
      case OoxmlElement.SizeRepresents:
        draft.bubbleMeasure = valueOf(attributes);
        return true;
      case OoxmlElement.DispBlanksAs:
        draft.blanks = valueOf(attributes);
        return true;
      default:
        return false;
    }
  };

  const openGroupPart = (
    target: GroupDraft,
    local: string,
    attributes: readonly XmlAttribute[],
  ): boolean => {
    switch (local) {
      case OoxmlElement.BarDir:
        target.direction = valueOf(attributes);
        return true;
      case OoxmlElement.RadarStyle:
        target.style = valueOf(attributes);
        return true;
      case OoxmlElement.Grouping:
        target.grouping = valueOf(attributes);
        return true;
      case OoxmlElement.AxId:
        target.axes.push(valueOf(attributes) ?? '');
        return true;
      case OoxmlElement.Ser:
        series = {
          name: undefined,
          categories: undefined,
          values: undefined,
          order: target.series.length,
        };

        depth = 0;
        target.series.push(series);
        return true;
      default:
        return false;
    }
  };

  const openAxisPart = (
    target: AxisDraft,
    local: string,
    attributes: readonly XmlAttribute[],
  ): boolean => {
    switch (local) {
      case OoxmlElement.AxId:
        target.id = valueOf(attributes);
        return true;
      case OoxmlElement.Delete:
        target.hidden = TRUE_VALUES.has(valueOf(attributes) ?? DEFAULT_FLAG);
        return true;
      default:
        return false;
    }
  };

  const openSeriesPart = (local: string, attributes: readonly XmlAttribute[]): void => {
    switch (local) {
      case OoxmlElement.Order:
        if (series !== undefined && depth === 1) {
          series.order = numberOf(valueOf(attributes), series.order);
        }
        return;
      case OoxmlElement.F:
        if (series !== undefined && seriesField !== undefined) {
          startCapture(Capture.Formula);
        }
        return;
      case OoxmlElement.V:
        if (series !== undefined && series.name === undefined && seriesField === SeriesField.Name) {
          startCapture(Capture.Value);
        }
        return;
      default:
        if (series !== undefined && depth === 1 && SERIES_FIELDS.has(local)) {
          seriesField = SERIES_FIELDS.get(local);
        }
    }
  };

  const openChart = (name: XmlName, attributes: readonly XmlAttribute[]): void => {
    depth += 1;

    if (PLOTS.has(name.local) || FOREIGN_PLOTS.has(name.local)) {
      group = {
        plot: name.local,
        axes: [],
        series: [],
        direction: undefined,
        style: undefined,
        grouping: undefined,
      };

      draft.groups.push(group);
      return;
    }
    if (CATEGORY_AXES.has(name.local)) {
      axis = { id: undefined, hidden: false };
      draft.categoryAxes.push(axis);
      return;
    }
    if (name.local === OoxmlElement.Title) {
      inTitle += 1;
      return;
    }
    if (name.local === OoxmlElement.PlotArea) {
      inPlotArea += 1;
      return;
    }
    if (group !== undefined && openGroupPart(group, name.local, attributes)) {
      return;
    }
    if (axis !== undefined && openAxisPart(axis, name.local, attributes)) {
      return;
    }
    if (openSetting(name.local, attributes)) {
      return;
    }

    openSeriesPart(name.local, attributes);
  };

  const closeCapture = (): void => {
    if (series !== undefined && capture === Capture.Formula && seriesField !== undefined) {
      series[seriesField] = formulaOf(text);
    } else if (series !== undefined && capture === Capture.Value) {
      series.name = text;
    }
    capture = undefined;
  };

  const closeChart = (name: XmlName): void => {
    depth -= 1;

    switch (name.local) {
      case OoxmlElement.Title:
        inTitle -= 1;
        return;
      case OoxmlElement.PlotArea:
        inPlotArea -= 1;
        return;
      case OoxmlElement.CatAx:
      case OoxmlElement.DateAx:
        axis = undefined;
        return;
      case OoxmlElement.Ser:
        series = undefined;
        seriesField = undefined;
        return;
      case OoxmlElement.F:
      case OoxmlElement.V:
        closeCapture();
        return;
      default:
        if (name.local === group?.plot) {
          group = undefined;
        } else if (series !== undefined && SERIES_FIELDS.get(name.local) === seriesField) {
          seriesField = undefined;
        }
    }
  };

  return {
    open: (name: XmlName, attributes: readonly XmlAttribute[]): void => {
      if (name.uri === CHART) {
        openChart(name, attributes);
      } else if (isTitleText(name) && inTitle > 0 && inPlotArea === 0) {
        capture = Capture.Title;
      }
    },
    text: (chunk: string): void => {
      if (capture === Capture.Title) {
        draft.title = (draft.title ?? '') + chunk;
      } else if (capture !== undefined) {
        text += chunk;
      }
    },
    close: (name: XmlName): void => {
      if (name.uri === CHART) {
        closeChart(name);
      } else if (isTitleText(name) && capture === Capture.Title) {
        capture = undefined;
      }
    },
    result: (): ChartReading => chartOf(draft),
  };
};

export const readChartPart = async (
  archive: ZipArchive,
  path: string,
  options: PartOptions,
): Promise<ChartReading> => {
  const drafter = createChartDrafter();

  try {
    await readPart(archive, path, drafter, options);
  } catch (error) {
    if (error instanceof XlsxPartError) {
      return { ok: false, label: 'chart' };
    }
    throw error;
  }
  return drafter.result();
};
