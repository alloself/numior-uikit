import type { ChartSpec } from '@numior/charts';
import type { FloatingPlacement, VersionRead } from '@numior/primitives';
import type { NuiTableExposed, NuiTableOverlaySlot, NuiTableRect } from '@numior/table';
import type { NuiMenuEntry, NuiMenuFocus } from '@numior/vue';
import type { ComputedRef, Ref, ShallowRef } from 'vue';
import type {
  BookLocale,
  CellAddress,
  DrawingContent,
  DrawingKind,
  DrawingMark,
  DrawingSize,
  Sheet,
  SheetChart,
  SheetChartForm,
  SheetChartRole,
  SheetDrawing,
  Workbook,
} from '../../core';
import type {
  DrawingPasting,
  FrameGrip,
  Refuse,
  SheetCells,
  SheetEditing,
  SheetPopover,
  SheetSelection,
} from '../sheet.types';
import type { NuiSpreadsheetMessages } from '../spreadsheet.messages';

export interface LineSizes {
  readonly width: (col: number) => number;
  readonly height: (row: number) => number;
}

export interface DrawingSpan {
  readonly from: DrawingMark;
  readonly last: CellAddress;
  readonly width: number;
  readonly height: number;
  readonly cells?: DrawingSize | undefined;
}

export type ChartContent = Extract<DrawingContent, { readonly kind: typeof DrawingKind.Chart }>;

export interface ChartSource {
  readonly book: Workbook;
  readonly sheet: Sheet;
  readonly locale: BookLocale;
  readonly seriesName: (index: number) => string;
}

export type ShownDrawing =
  | {
      readonly kind: typeof ShownDrawingKind.Picture;
      readonly drawing: SheetDrawing;
      readonly span: DrawingSpan;
      readonly url: string | undefined;
      readonly label: string;
    }
  | {
      readonly kind: typeof ShownDrawingKind.Chart;
      readonly drawing: SheetDrawing;
      readonly span: DrawingSpan;
      readonly spec: ChartSpec;
      readonly title: string | undefined;
      readonly legend: boolean;
      readonly adjustable: boolean;
      readonly label: string;
    }
  | {
      readonly kind: typeof ShownDrawingKind.Foreign;
      readonly drawing: SheetDrawing;
      readonly span: DrawingSpan;
      readonly label: string;
    };

export type ShownDrawingKind = (typeof ShownDrawingKind)[keyof typeof ShownDrawingKind];

export interface DrawingBodyProps {
  readonly shown: ShownDrawing;
}

export interface DrawingFrozen {
  readonly rows: number;
  readonly cols: number;
}

export interface DrawingRoom {
  readonly start: number | undefined;
  readonly end: number | undefined;
  readonly top: number | undefined;
  readonly bottom: number | undefined;
}

export interface DrawingPlace {
  readonly rect: NuiTableRect;
  readonly frame: NuiTableRect;
  readonly room: DrawingRoom;
}

export interface PlacedDrawing extends DrawingPlace {
  readonly shown: ShownDrawing;
}

export interface DrawingBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface DrawingEdges {
  readonly start: number;
  readonly top: number;
  readonly end: number;
  readonly bottom: number;
}

export interface DrawingEdgeLimits {
  readonly box: DrawingBox;
  readonly keepRatio: boolean;
}

export interface DrawingMoving {
  readonly id: string;
  readonly span: DrawingSpan;
}

export interface DrawingOrigin {
  readonly sheet: string;
  readonly id: string;
}

export interface DrawingCopy {
  readonly drawing: SheetDrawing;
  readonly origins: readonly DrawingOrigin[];
  readonly size: DrawingSize;
  readonly text: string;
  readonly cut: boolean;
}

export interface DrawingClipOptions {
  readonly book: () => Workbook;
  readonly sheet: () => Sheet | undefined;
  readonly selected: () => ShownDrawing | undefined;
  readonly active: () => CellAddress | undefined;
  readonly messages: () => NuiSpreadsheetMessages;
  readonly announce: (text: string) => void;
  readonly notify: (text: string) => void;
  readonly select: (id: string, name: string) => void;
  readonly taken: () => void;
  readonly editing: SheetEditing;
}

export interface DrawingClip extends DrawingPasting {
  readonly cutId: ComputedRef<string | undefined>;
  readonly copy: (shown: ShownDrawing) => void;
  readonly cut: (shown: ShownDrawing) => void;
  readonly release: () => void;
}

export interface SheetDrawingsProps {
  readonly drawings: readonly ShownDrawing[];
  readonly rectOf: NuiTableOverlaySlot['rectOf'];
  readonly tableRangeOf: SheetCells['tableRangeOf'];
  readonly frozenRows: number;
  readonly frozenCols: number;
  readonly selected: string | undefined;
  readonly cut: string | undefined;
  readonly moving: DrawingMoving | undefined;
  readonly editable: boolean;
  readonly settingsLabel: string;
}

export interface SheetDrawingsOptions {
  readonly book: () => Workbook;
  readonly sheet: () => Sheet | undefined;
  readonly locale: () => BookLocale;
  readonly messages: () => NuiSpreadsheetMessages;
  readonly revision: VersionRead;
}

export interface DrawingEditOptions {
  readonly sheet: () => Sheet | undefined;
  readonly drawings: () => readonly ShownDrawing[];
  readonly readonly: () => boolean;
  readonly rtl: () => boolean;
  readonly messages: () => NuiSpreadsheetMessages;
  readonly announce: (text: string) => void;
  readonly focus: () => void;
  readonly openSettings: () => void;
  readonly openMenu: (shown: ShownDrawing, event: MouseEvent | undefined) => void;
  readonly copy: (shown: ShownDrawing) => void;
  readonly cut: (shown: ShownDrawing) => void;
  readonly editing: SheetEditing;
  readonly table: Readonly<ShallowRef<NuiTableExposed | null>>;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
}

export interface DrawingMenuOptions {
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly body: Readonly<ShallowRef<HTMLElement | null>>;
  readonly spot: Readonly<ShallowRef<HTMLElement | null>>;
  readonly messages: () => NuiSpreadsheetMessages;
  readonly drawings: () => readonly ShownDrawing[];
  readonly pressed: () => ShownDrawing | undefined;
  readonly request: (event: MouseEvent, shown: ShownDrawing) => void;
  readonly copy: (shown: ShownDrawing) => void;
  readonly cut: (shown: ShownDrawing) => void;
  readonly toFront: (shown: ShownDrawing) => void;
  readonly toBack: (shown: ShownDrawing) => void;
  readonly remove: (shown: ShownDrawing) => void;
  readonly openSettings: (shown: ShownDrawing) => void;
  readonly show: (focus: NuiMenuFocus | undefined) => void;
}

export interface DrawingMenu {
  readonly open: Ref<boolean>;
  readonly anchor: Readonly<ShallowRef<HTMLElement | null>>;
  readonly items: ComputedRef<readonly NuiMenuEntry[]>;
  show(shown: ShownDrawing, event: MouseEvent | undefined): void;
}

export interface InsertSpotOptions {
  readonly cells: () => SheetCells | undefined;
  readonly rtl: () => boolean;
  readonly table: Readonly<ShallowRef<NuiTableExposed | null>>;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
}

export interface InsertSpot {
  readonly start: () => CellAddress | undefined;
  readonly end: () => CellAddress | undefined;
  readonly room: () => DrawingSize | undefined;
}

export interface DrawingInsertOptions extends InsertSpotOptions {
  readonly sheet: () => Sheet | undefined;
  readonly readonly: () => boolean;
  readonly messages: () => NuiSpreadsheetMessages;
  readonly refuse: Refuse;
  readonly select: (id: string, name: string) => void;
  readonly editing: SheetEditing;
}

export interface ChartInsertOptions extends DrawingInsertOptions {
  readonly book: () => Workbook;
  readonly selection: SheetSelection;
}

export interface PictureInsert {
  readonly tools: () => readonly NuiMenuEntry[];
  readonly onPaste: (event: ClipboardEvent) => void;
}

export interface DrawingEdit {
  readonly selectedId: Readonly<ShallowRef<string | undefined>>;
  readonly moving: Readonly<ShallowRef<DrawingMoving | undefined>>;
  readonly dragging: Readonly<ShallowRef<boolean>>;
  readonly editable: ComputedRef<boolean>;
  readonly selected: ComputedRef<ShownDrawing | undefined>;
  select(shown: ShownDrawing): void;
  selectNew(id: string, name: string): void;
  deselect(): void;
  openSettings(shown: ShownDrawing): void;
  cut(shown: ShownDrawing): void;
  toFront(shown: ShownDrawing): void;
  toBack(shown: ShownDrawing): void;
  remove(shown: ShownDrawing): void;
  pressed(): ShownDrawing | undefined;
  onContextmenu(event: MouseEvent, shown: ShownDrawing): void;
  onDown(event: PointerEvent, shown: ShownDrawing): void;
  onGripDown(event: PointerEvent, shown: ShownDrawing, grip: FrameGrip): void;
  onMove(event: PointerEvent): void;
  onUp(): void;
  onCancel(): void;
  onRootDown(event: PointerEvent): void;
  onKeydown(event: KeyboardEvent): void;
}

export interface ChartRoleChoice {
  readonly role: SheetChartRole;
  readonly lane: number | undefined;
}

export interface ChartLaneChoice {
  readonly lane: number;
  readonly label: string;
}

export interface ChartSettingsOptions {
  readonly book: () => Workbook;
  readonly locale: () => BookLocale;
  readonly messages: () => NuiSpreadsheetMessages;
  readonly refuse: Refuse;
  readonly sheet: () => Sheet | undefined;
  readonly selected: () => ShownDrawing | undefined;
  readonly editing: SheetEditing;
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  readonly focusPanel: () => void;
  readonly back: () => void;
}

export interface ChartSettings {
  readonly popover: SheetPopover;
  readonly chart: ComputedRef<SheetChart | undefined>;
  readonly names: ComputedRef<readonly string[]>;
  readonly roles: ComputedRef<readonly ChartRoleChoice[]>;
  readonly lanes: ComputedRef<readonly ChartLaneChoice[]>;
  readonly placement: Readonly<ShallowRef<FloatingPlacement>>;
  show(): void;
  change(chart: SheetChart): void;
  reshape(form: SheetChartForm): void;
  assign(role: SheetChartRole, lane: number | undefined): void;
}

export interface ChartSettingsPanelProps {
  readonly chart: SheetChart;
  readonly names: readonly string[];
  readonly roles: readonly ChartRoleChoice[];
  readonly lanes: readonly ChartLaneChoice[];
  readonly titleId: string;
  readonly texts: NuiSpreadsheetMessages;
}

export interface ChartSettingsPopoverProps {
  readonly settings: ChartSettings;
  readonly texts: NuiSpreadsheetMessages;
}

export const ShownDrawingKind = {
  Picture: 'picture',
  Chart: 'chart',
  Foreign: 'foreign',
} as const;
