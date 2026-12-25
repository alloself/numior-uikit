import { clamp, groupBy, sortBy } from 'lodash-es';
import { emuOfPixels } from '../../core/drawings/drawings';
import { hasPrices } from '../../core/drawings/chart-quotes';
import {
  LARGEST_BUBBLE_SCALE,
  DrawingAnchorKind,
  DrawingPlacement,
  SheetChartBubbleMeasure,
  SheetChartGaps,
  SheetChartKind,
  SheetChartMark,
  SheetChartQuote,
  SheetChartSeriesAxis,
  SheetChartStacking,
  type DrawingAnchor,
  type DrawingMark,
  type SheetChart,
  type SheetChartSeries,
  type SheetDrawing,
} from '../../core/drawings/drawing.types';
import type { FormulaNode } from '../../core/formula/formula.types';
import { printFormula } from '../../core/formula/printer';
import { escapeAttribute, escapeText } from '../xml/writer';

interface AxisPair {
  readonly category: number;
  readonly value: number;
}

interface AxisXml {
  readonly tag: string;
  readonly id: number;
  readonly cross: number;
  readonly position: string;
  readonly grid?: boolean;
  readonly hidden?: boolean;
  readonly opposite?: boolean;
}

const HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

const SPREADSHEET_DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';

const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/main';

const CHART = 'http://schemas.openxmlformats.org/drawingml/2006/chart';

const RELATIONSHIPS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const AXES: Readonly<Record<SheetChartSeriesAxis, AxisPair>> = {
  [SheetChartSeriesAxis.Primary]: { category: 111, value: 222 },
  [SheetChartSeriesAxis.Secondary]: { category: 333, value: 444 },
};

const MARK_KINDS: Readonly<Record<SheetChartMark, SheetChartKind>> = {
  [SheetChartMark.Area]: SheetChartKind.Area,
  [SheetChartMark.Column]: SheetChartKind.Column,
  [SheetChartMark.Line]: SheetChartKind.Line,
};

const QUOTE_ORDER: readonly SheetChartSeries['quote'][] = [
  SheetChartQuote.Open,
  SheetChartQuote.High,
  SheetChartQuote.Low,
  SheetChartQuote.Close,
];

const DOUGHNUT_HOLE = 0.5;

const HOLE_PERCENTS = { least: 1, most: 90 } as const;

const NUMBER_KINDS: ReadonlySet<SheetChartKind> = new Set([
  SheetChartKind.Scatter,
  SheetChartKind.Bubble,
]);

const NAMESPACES = `xmlns:xdr="${SPREADSHEET_DRAWING}" xmlns:a="${DRAWING}" xmlns:r="${RELATIONSHIPS}"`;

const axisIds = ({ category, value }: AxisPair): string =>
  `<c:axId val="${String(category)}"/><c:axId val="${String(value)}"/>`;

const formulaXml = (node: FormulaNode): string => `<c:f>${escapeText(printFormula(node))}</c:f>`;

const nameXml = (name: SheetChartSeries['name']): string => {
  if (name === undefined) {
    return '';
  }
  return typeof name === 'string'
    ? `<c:tx><c:v>${escapeText(name)}</c:v></c:tx>`
    : `<c:tx><c:strRef>${formulaXml(name)}</c:strRef></c:tx>`;
};

const referenceXml = (tag: string, kind: string, node: FormulaNode | undefined): string =>
  node === undefined ? '' : `<c:${tag}><c:${kind}>${formulaXml(node)}</c:${kind}></c:${tag}>`;

const seriesHead = (series: SheetChartSeries, index: number): string =>
  `<c:idx val="${String(index)}"/><c:order val="${String(index)}"/>${nameXml(series.name)}`;

const plainSeries = (series: SheetChartSeries, index: number): string =>
  `<c:ser>${seriesHead(series, index)}${referenceXml('cat', 'strRef', series.categories)}${referenceXml('val', 'numRef', series.values)}</c:ser>`;

const dotSeries = (series: SheetChartSeries, index: number): string =>
  `<c:ser>${seriesHead(series, index)}<c:spPr><a:ln w="19050"><a:noFill/></a:ln></c:spPr>${referenceXml('xVal', 'numRef', series.categories)}${referenceXml('yVal', 'numRef', series.values)}</c:ser>`;

const bubbleSeries = (series: SheetChartSeries, index: number): string =>
  `<c:ser>${seriesHead(series, index)}<c:invertIfNegative val="0"/>${referenceXml('xVal', 'numRef', series.categories)}${referenceXml('yVal', 'numRef', series.values)}${referenceXml('bubbleSize', 'numRef', series.sizes)}</c:ser>`;

const quoteSeries = (series: SheetChartSeries, index: number): string => {
  const symbol = series.quote === SheetChartQuote.Close ? 'dash' : 'none';

  return `<c:ser>${seriesHead(series, index)}<c:spPr><a:ln w="19050"><a:noFill/></a:ln></c:spPr><c:marker><c:symbol val="${symbol}"/></c:marker>${referenceXml('cat', 'strRef', series.categories)}${referenceXml('val', 'numRef', series.values)}</c:ser>`;
};

const groupingOf = (stacking: SheetChartStacking, plain: string): string => {
  switch (stacking) {
    case SheetChartStacking.None:
      return plain;
    case SheetChartStacking.Stacked:
      return 'stacked';
    case SheetChartStacking.Percent:
      return 'percentStacked';
  }
};

const axisXml = ({ tag, id, cross, position, grid, hidden, opposite }: AxisXml): string =>
  `<c:${tag}><c:axId val="${String(id)}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="${hidden === true ? '1' : '0'}"/><c:axPos val="${position}"/>${grid === true ? '<c:majorGridlines/>' : ''}<c:crossAx val="${String(cross)}"/><c:crosses val="${opposite === true ? 'max' : 'autoZero'}"/></c:${tag}>`;

const holePercent = (hole = DOUGHNUT_HOLE): number =>
  clamp(Math.round(hole * 100), HOLE_PERCENTS.least, HOLE_PERCENTS.most);

const primaryAxes = (kind: SheetChartKind): string => {
  const { category, value } = AXES[SheetChartSeriesAxis.Primary];
  const sideways = kind === SheetChartKind.Bar;
  const tag = NUMBER_KINDS.has(kind) ? 'valAx' : 'catAx';

  return (
    axisXml({ tag, id: category, cross: value, position: sideways ? 'l' : 'b' }) +
    axisXml({
      tag: 'valAx',
      id: value,
      cross: category,
      position: sideways ? 'b' : 'l',
      grid: true,
    })
  );
};

const secondaryAxes = (): string => {
  const { category, value } = AXES[SheetChartSeriesAxis.Secondary];

  return (
    axisXml({ tag: 'valAx', id: value, cross: category, position: 'r', opposite: true }) +
    axisXml({ tag: 'catAx', id: category, cross: value, position: 'b', hidden: true })
  );
};

const barXml = (
  kind: SheetChartKind,
  stacking: SheetChartStacking,
  series: string,
  ids: string,
): string => {
  const direction = kind === SheetChartKind.Bar ? 'bar' : 'col';
  const overlap = stacking === SheetChartStacking.None ? '' : '<c:overlap val="100"/>';

  return `<c:barChart><c:barDir val="${direction}"/><c:grouping val="${groupingOf(stacking, 'clustered')}"/><c:varyColors val="0"/>${series}<c:gapWidth val="150"/>${overlap}${ids}</c:barChart>`;
};

const stockXml = (series: string, opened: boolean, ids: string): string => {
  const bars = opened
    ? '<c:upDownBars><c:gapWidth val="150"/><c:upBars/><c:downBars/></c:upDownBars>'
    : '';

  return `<c:stockChart>${series}<c:hiLowLines/>${bars}${ids}</c:stockChart>`;
};

const groupXml = (
  kind: SheetChartKind,
  stacking: SheetChartStacking,
  series: string,
  axes: AxisPair,
  opened = false,
): string => {
  const grouping = `<c:grouping val="${groupingOf(stacking, 'standard')}"/>`;
  const ids = axisIds(axes);

  switch (kind) {
    case SheetChartKind.Stock:
      return stockXml(series, opened, ids);
    case SheetChartKind.Line:
      return `<c:lineChart>${grouping}<c:varyColors val="0"/>${series}<c:marker val="1"/>${ids}</c:lineChart>`;
    case SheetChartKind.Area:
      return `<c:areaChart>${grouping}<c:varyColors val="0"/>${series}${ids}</c:areaChart>`;
    default:
      return barXml(kind, stacking, series, ids);
  }
};

const axisOf = (chart: SheetChart, series: SheetChartSeries): SheetChartSeriesAxis =>
  (chart.kind === SheetChartKind.Bar ? undefined : series.axis) ?? SheetChartSeriesAxis.Primary;

const kindOf = ({ kind }: SheetChart, { mark, quote }: SheetChartSeries): SheetChartKind => {
  if (kind === SheetChartKind.Stock) {
    return quote === undefined ? MARK_KINDS[mark ?? SheetChartMark.Line] : kind;
  }
  return kind === SheetChartKind.Bar || mark === undefined ? kind : MARK_KINDS[mark];
};

const withoutQuote = ({ quote: _quote, ...series }: SheetChartSeries): SheetChartSeries => series;

const quotesInOrder = (chart: SheetChart): readonly SheetChartSeries[] => {
  if (!hasPrices(chart)) {
    return chart.series.map(withoutQuote);
  }

  const quotes = sortBy(
    chart.series.filter(({ quote }) => quote !== undefined),
    ({ quote }) => QUOTE_ORDER.indexOf(quote),
  ).values();

  return chart.series.map((series) =>
    series.quote === undefined ? series : (quotes.next().value ?? series),
  );
};

const groupsXml = (chart: SheetChart): string => {
  if (chart.series.length === 0) {
    const kind = chart.kind === SheetChartKind.Stock ? SheetChartKind.Line : chart.kind;

    return groupXml(kind, chart.stacking, '', AXES[SheetChartSeriesAxis.Primary]);
  }

  const groups = groupBy(
    quotesInOrder(chart).map((series, index) => ({
      kind: kindOf(chart, series),
      axis: axisOf(chart, series),
      xml: series.quote === undefined ? plainSeries(series, index) : quoteSeries(series, index),
    })),
    ({ axis, kind }) => `${axis} ${kind}`,
  );

  const ordered = sortBy(Object.values(groups), ([first]) =>
    first?.axis === SheetChartSeriesAxis.Secondary ? 1 : 0,
  );

  return ordered
    .map((group) => {
      const [first] = group;
      const kind = first?.kind ?? chart.kind;

      return groupXml(
        kind,
        kind === chart.kind ? chart.stacking : SheetChartStacking.None,
        group.map(({ xml }) => xml).join(''),
        AXES[first?.axis ?? SheetChartSeriesAxis.Primary],
        chart.series.some(({ quote }) => quote === SheetChartQuote.Open),
      );
    })
    .join('');
};

const isSecondary = ({ axis }: SheetChartSeries): boolean =>
  axis === SheetChartSeriesAxis.Secondary;

const grounded = (chart: SheetChart): SheetChart =>
  chart.series.every(isSecondary)
    ? { ...chart, series: chart.series.map((series) => ({ ...series, axis: undefined })) }
    : chart;

const plainPlotXml = (chart: SheetChart): string => {
  const twoScales = chart.series.some(
    (series) => axisOf(chart, series) === SheetChartSeriesAxis.Secondary,
  );

  return groupsXml(chart) + primaryAxes(chart.kind) + (twoScales ? secondaryAxes() : '');
};

const radarXml = (chart: SheetChart): string => {
  const filled = chart.series.every((series) => series.mark === SheetChartMark.Area);
  const style = filled ? 'filled' : 'marker';

  return `<c:radarChart><c:radarStyle val="${style}"/><c:varyColors val="0"/>${chart.series.map(plainSeries).join('')}${axisIds(AXES[SheetChartSeriesAxis.Primary])}</c:radarChart>${primaryAxes(chart.kind)}`;
};

const bubblePercent = (scale = 1): number =>
  Math.round(clamp(scale, 0, LARGEST_BUBBLE_SCALE) * 100);

const bubbleXml = (chart: SheetChart): string => {
  const { bubbles } = chart;
  const measure = bubbles?.by === SheetChartBubbleMeasure.Width ? 'w' : 'area';

  return `<c:bubbleChart><c:varyColors val="0"/>${chart.series.map(bubbleSeries).join('')}<c:bubbleScale val="${String(bubblePercent(bubbles?.scale))}"/><c:showNegBubbles val="0"/><c:sizeRepresents val="${measure}"/>${axisIds(AXES[SheetChartSeriesAxis.Primary])}</c:bubbleChart>${primaryAxes(chart.kind)}`;
};

const plotXml = (chart: SheetChart): string => {
  switch (chart.kind) {
    case SheetChartKind.Column:
    case SheetChartKind.Bar:
    case SheetChartKind.Line:
    case SheetChartKind.Area:
    case SheetChartKind.Stock:
      return plainPlotXml(grounded(chart));
    case SheetChartKind.Pie:
      return `<c:pieChart><c:varyColors val="1"/>${chart.series.map(plainSeries).join('')}<c:firstSliceAng val="0"/></c:pieChart>`;
    case SheetChartKind.Doughnut:
      return `<c:doughnutChart><c:varyColors val="1"/>${chart.series.map(plainSeries).join('')}<c:firstSliceAng val="0"/><c:holeSize val="${String(holePercent(chart.hole))}"/></c:doughnutChart>`;
    case SheetChartKind.Radar:
      return radarXml(chart);
    case SheetChartKind.Bubble:
      return bubbleXml(chart);
    case SheetChartKind.Scatter:
      return `<c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>${chart.series.map(dotSeries).join('')}${axisIds(AXES[SheetChartSeriesAxis.Primary])}</c:scatterChart>${primaryAxes(chart.kind)}`;
  }
};

const titleXml = (title: string | undefined): string =>
  title === undefined
    ? '<c:autoTitleDeleted val="1"/>'
    : `<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:r><a:t>${escapeText(title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>`;

export const chartXml = (chart: SheetChart): string => {
  const blanks = chart.gaps === SheetChartGaps.Connect ? 'span' : 'gap';

  const legend = chart.legend
    ? '<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>'
    : '';

  return `${HEADER}<c:chartSpace xmlns:c="${CHART}" xmlns:a="${DRAWING}" xmlns:r="${RELATIONSHIPS}"><c:chart>${titleXml(chart.title)}<c:plotArea><c:layout/>${plotXml(chart)}</c:plotArea>${legend}<c:plotVisOnly val="1"/><c:dispBlanksAs val="${blanks}"/></c:chart></c:chartSpace>`;
};

const markXml = (tag: string, mark: DrawingMark): string =>
  `<xdr:${tag}><xdr:col>${String(mark.col)}</xdr:col><xdr:colOff>${String(emuOfPixels(mark.dx))}</xdr:colOff><xdr:row>${String(mark.row)}</xdr:row><xdr:rowOff>${String(emuOfPixels(mark.dy))}</xdr:rowOff></xdr:${tag}>`;

const extentXml = (width: number, height: number): string =>
  `<xdr:ext cx="${String(emuOfPixels(width))}" cy="${String(emuOfPixels(height))}"/>`;

const editAs = (placement: DrawingPlacement): string =>
  placement === DrawingPlacement.TwoCell ? '' : ` editAs="${placement}"`;

const wrapAnchor = (anchor: DrawingAnchor, content: string): string => {
  switch (anchor.kind) {
    case DrawingAnchorKind.Cells:
      return `<xdr:twoCellAnchor ${NAMESPACES}${editAs(anchor.placement)}>${markXml('from', anchor.from)}${markXml('to', anchor.to)}${content}<xdr:clientData/></xdr:twoCellAnchor>`;
    case DrawingAnchorKind.Cell:
      return `<xdr:oneCellAnchor ${NAMESPACES}>${markXml('from', anchor.from)}${extentXml(anchor.width, anchor.height)}${content}<xdr:clientData/></xdr:oneCellAnchor>`;
    case DrawingAnchorKind.Point:
      return `<xdr:absoluteAnchor ${NAMESPACES}><xdr:pos x="${String(emuOfPixels(anchor.x))}" y="${String(emuOfPixels(anchor.y))}"/>${extentXml(anchor.width, anchor.height)}${content}<xdr:clientData/></xdr:absoluteAnchor>`;
  }
};

const shapeXml = ({ name, alt }: Pick<SheetDrawing, 'name' | 'alt'>, shape: number): string =>
  `<xdr:cNvPr id="${String(shape)}" name="${escapeAttribute(name)}" descr="${escapeAttribute(alt)}"/>`;

export const chartAnchorXml = (
  drawing: Pick<SheetDrawing, 'anchor' | 'name' | 'alt'>,
  shape: number,
  relationship: string,
): string =>
  wrapAnchor(
    drawing.anchor,
    `<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr>${shapeXml(drawing, shape)}<xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${CHART}"><c:chart xmlns:c="${CHART}" r:id="${relationship}"/></a:graphicData></a:graphic></xdr:graphicFrame>`,
  );

export const pictureAnchorXml = (
  drawing: Pick<SheetDrawing, 'anchor' | 'name' | 'alt'>,
  shape: number,
  relationship: string,
): string =>
  wrapAnchor(
    drawing.anchor,
    `<xdr:pic><xdr:nvPicPr>${shapeXml(drawing, shape)}<xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="${relationship}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>`,
  );

export const drawingXml = (anchors: string): string =>
  `${HEADER}<xdr:wsDr xmlns:xdr="${SPREADSHEET_DRAWING}" xmlns:a="${DRAWING}">${anchors}</xdr:wsDr>`;
