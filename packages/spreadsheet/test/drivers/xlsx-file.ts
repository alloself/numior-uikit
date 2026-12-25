import {
  createCellClips,
  createCellEditor,
  createStepper,
  createWorkbookHistory,
  parseCell,
  parseRange,
  type LineAxis,
  type Sheet,
  type WorkbookStep,
} from '../../src/core';
import { readWorkbook, readZip, writeWorkbook, type Bytes, type XlsxLoss } from '../../src/xlsx';

const at = (address: string): { readonly row: number; readonly col: number } => {
  const cell = parseCell(address);

  if (cell === undefined) {
    throw new Error(`${address} is not a cell`);
  }
  return cell;
};

export const openFile = async (bytes: Bytes) => {
  const read = await readWorkbook(bytes);

  if (read.kind === 'rejected') {
    throw new Error(`the package was rejected: ${read.reason} ${read.detail ?? ''}`);
  }

  const { book, calculator, source, report } = read;
  const editor = createCellEditor(book, calculator);
  const stepper = createStepper(book, calculator);
  const history = createWorkbookHistory(stepper);
  const clips = createCellClips(book, calculator);

  const sheetNamed = (name: string): Sheet => {
    const sheet = book.sheet(name);

    if (sheet === undefined) {
      throw new Error(`${name} is missing`);
    }
    return sheet;
  };

  const commit = (step: WorkbookStep): void => {
    const outcome = history.commit([step]);

    if (!outcome.ok) {
      throw new Error(`the step was refused: ${outcome.reason}`);
    }
  };

  const lines = (
    kind: 'insertLines' | 'deleteLines',
    sheet: string,
    axis: LineAxis,
    line: number,
  ) => {
    commit({ kind, sheet, axis, at: line, count: 1 });
  };

  return {
    kind: read.kind,
    report,
    commit,
    undo: () => {
      history.undo();
    },
    clear: () => stepper.clear(),
    restore: (step: WorkbookStep) => stepper.apply(step),
    type: (address: string, text: string, sheet = 'Sales'): void => {
      const { row, col } = at(address);
      const typed = editor.input(sheetNamed(sheet), row, col, text);

      if (!typed.ok) {
        throw new Error(`${text} does not parse`);
      }
      commit(typed.step);
    },
    insertRow: (line: number, sheet = 'Sales'): void => {
      lines('insertLines', sheet, 'rows', line - 1);
    },
    deleteColumn: (line: number, sheet = 'Sales'): void => {
      lines('deleteLines', sheet, 'cols', line - 1);
    },
    cut: (range: string, to: string, sheet = 'Sales'): void => {
      const area = parseRange(range);
      const clip = area === undefined ? undefined : clips.copy(sheet, area);
      const moved = clip === undefined ? undefined : clips.move(sheet, clip, at(to));

      if (moved === undefined) {
        throw new Error(`${range} was not moved`);
      }
      commit(moved.step);
    },
    recalculate: () => {
      calculator.recalculate({ imported: true, budgetMs: Number.POSITIVE_INFINITY });
    },
    input: (address: string, sheet = 'Sales'): string => {
      const { row, col } = at(address);

      return editor.inputText(sheetNamed(sheet), row, col);
    },
    shown: (address: string, sheet = 'Sales'): string => {
      const { row, col } = at(address);

      return editor.shown(sheetNamed(sheet), row, col).text;
    },
    value: (address: string, sheet = 'Sales'): number | string | undefined => {
      const { row, col } = at(address);
      const value = sheetNamed(sheet).cells.get(row, col);

      return value.kind === 'number' || value.kind === 'string' ? value.value : undefined;
    },
    losses: async (): Promise<readonly XlsxLoss[]> =>
      (await writeWorkbook(book, calculator, { source })).report.losses,
    save: async ({ lossy = false, sourced = true } = {}): Promise<Bytes> => {
      const result = await writeWorkbook(book, calculator, {
        source: sourced ? source : undefined,
        lossy,
      });

      if (!result.ok) {
        throw new Error(`the book was refused: ${JSON.stringify(result.report.losses)}`);
      }
      return result.bytes;
    },
  };
};

export const partOf = async (bytes: Bytes, part: string): Promise<string> => {
  const zip = readZip(bytes);

  if (!zip.ok) {
    throw new Error('not a zip');
  }
  return zip.archive.has(part) ? zip.archive.text(part) : '';
};
