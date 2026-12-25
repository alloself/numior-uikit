import {
  EN_FORMULAS,
  MAX_COLS,
  MAX_ROWS,
  columnName,
  createCellEditor,
  formatRange,
  mergeCells,
  parseRange,
  pivotCaptions,
  parseFormula,
  printFormula,
  unmergeCells,
  type CellRange,
  type Sheet,
  type WorkbookStep,
} from '@numior/spreadsheet/core';
import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import {
  createBookNetwork,
  formulaCell,
  type BookClient,
  type BookNetwork,
} from './harness/workbook-network';

type NetAction = (typeof NetAction)[keyof typeof NetAction];

interface NetMove {
  readonly action: NetAction;
  readonly who: number;
  readonly sheet: number;
  readonly other: number;
  readonly row: number;
  readonly col: number;
  readonly pick: number;
}

interface Desk {
  readonly net: BookNetwork;
  readonly shared: boolean;
  made: number;
}

const NetAction = {
  Cells: 'cells',
  Formula: 'formula',
  Lines: 'lines',
  Format: 'format',
  Add: 'add',
  Rename: 'rename',
  Remove: 'remove',
  Name: 'name',
  Merge: 'merge',
  Undo: 'undo',
  Redo: 'redo',
  Send: 'send',
  Receive: 'receive',
  Cut: 'cut',
  Relink: 'relink',
  Late: 'late',
} as const;

const PEOPLE = ['ann', 'bob', 'cat'] as const;

const PROPERTY_TIMEOUT = 120_000;

const RUNS = 150;

const MOVES = 70;

const FEWEST_MOVES = 40;

const WHOLE_LINE_MERGES = 7;

const COLUMNS = 'ABCDE';

const FORMATS = ['0.00', '0%', '@'] as const;

const ORIGIN = { row: 0, col: 0 };

const PLAIN_SHEET = /^[A-Za-z][A-Za-z0-9]*$/u;

const EDITS = [
  NetAction.Cells,
  NetAction.Formula,
  NetAction.Lines,
  NetAction.Format,
  NetAction.Add,
  NetAction.Rename,
  NetAction.Remove,
  NetAction.Name,
  NetAction.Merge,
  NetAction.Undo,
  NetAction.Redo,
] as const;

const NET_MOVE: fc.Arbitrary<NetMove> = fc.record({
  action: fc.oneof(
    { weight: 3, arbitrary: fc.constant(NetAction.Send) },
    { weight: 3, arbitrary: fc.constant(NetAction.Receive) },
    { weight: 1, arbitrary: fc.constantFrom(NetAction.Cut, NetAction.Relink, NetAction.Late) },
    { weight: 10, arbitrary: fc.constantFrom(...EDITS) },
  ),
  who: fc.nat({ max: PEOPLE.length - 1 }),
  sheet: fc.nat(),
  other: fc.nat(),
  row: fc.nat({ max: 7 }),
  col: fc.nat({ max: 4 }),
  pick: fc.nat(),
});

const quoted = (name: string): string => (PLAIN_SHEET.test(name) ? `${name}!` : `'${name}'!`);

const parsed = (text: string, place: { readonly row: number; readonly col: number }) => {
  const result = parseFormula(text, EN_FORMULAS, place);

  if (!result.ok) {
    throw new Error(`${text} does not parse`);
  }
  return result.ast;
};

const clientOf = (desk: Desk, who: number): BookClient => {
  const client = desk.net.clients[who % desk.net.clients.length];

  if (client === undefined) {
    throw new Error('the network has no clients');
  }
  return client;
};

const sheetNameOf = (client: BookClient, pick: number): string => {
  const { sheets } = client.book;

  return sheets[pick % sheets.length]?.name ?? '';
};

const tokenOf = (desk: Desk, who: number): string => {
  desk.made += 1;
  return `${PEOPLE[who] ?? 'who'}${String(desk.made)}`;
};

const spanText = (client: BookClient, move: NetMove): string => {
  const first = sheetNameOf(client, move.other);
  const last = sheetNameOf(client, move.sheet);

  return `=TEXTJOIN(",",FALSE,'${first}:${last}'!B${String(1 + (move.pick % 4))}:B5)`;
};

const lineText = (client: BookClient, move: NetMove): string =>
  move.pick % 2 === 0
    ? `=${quoted(sheetNameOf(client, move.other))}${COLUMNS[move.pick % COLUMNS.length] ?? 'A'}${String(1 + (move.pick % 8))}&"!"`
    : `=COUNTA(A${String(1 + (move.pick % 4))}:${COLUMNS[move.other % COLUMNS.length] ?? 'A'}${String(5 + (move.pick % 4))})`;

const formulaText = (client: BookClient, move: NetMove): string =>
  move.pick % 3 === 0 ? spanText(client, move) : lineText(client, move);

const mergedArea = ({ row, col, pick }: NetMove): CellRange => {
  const block = { top: row, left: col, bottom: row + 1 + (pick % 2), right: col + 1 };

  switch (pick % WHOLE_LINE_MERGES) {
    case 0:
      return { ...block, top: 0, bottom: MAX_ROWS - 1 };
    case 1:
      return { ...block, left: 0, right: MAX_COLS - 1 };
    default:
      return block;
  }
};

const mergeSteps = (client: BookClient, move: NetMove): readonly WorkbookStep[] => {
  const owner = client.book.sheet(sheetNameOf(client, move.sheet));

  if (owner === undefined) {
    return [];
  }

  const merge = mergedArea(move);

  return move.other % 3 === 0
    ? unmergeCells(owner, [merge])
    : mergeCells(client.book, client.calculator, owner, [merge]).steps;
};

const addedStep = (desk: Desk, client: BookClient, move: NetMove): WorkbookStep => {
  const count = client.book.sheets.length;

  return {
    kind: 'addSheet',
    name: desk.shared ? `Sheet${String(count + 1)}` : `${tokenOf(desk, move.who)}S`,
    index: move.pick % (count + 1),
  };
};

const renamedStep = (desk: Desk, client: BookClient, move: NetMove): WorkbookStep => ({
  kind: 'renameSheet',
  from: sheetNameOf(client, move.sheet),
  to: desk.shared ? `Tab${String(1 + (move.pick % 4))}` : `${tokenOf(desk, move.who)} T`,
});

const namedStep = (desk: Desk, client: BookClient, move: NetMove): WorkbookStep => ({
  kind: 'setName',
  name: desk.shared ? 'Total' : `${PEOPLE[move.who] ?? 'who'}Name`,
  ast: parsed(
    `=${quoted(sheetNameOf(client, move.sheet))}$A$1:$B$${String(2 + (move.pick % 5))}`,
    ORIGIN,
  ),
});

const droppedStep = (client: BookClient, move: NetMove): WorkbookStep | undefined =>
  client.book.sheets.length < 2
    ? undefined
    : { kind: 'removeSheet', name: sheetNameOf(client, move.sheet) };

const sheetStep = (desk: Desk, client: BookClient, move: NetMove): WorkbookStep | undefined => {
  switch (move.action) {
    case NetAction.Add:
      return addedStep(desk, client, move);
    case NetAction.Rename:
      return renamedStep(desk, client, move);
    case NetAction.Remove:
      return droppedStep(client, move);
    case NetAction.Name:
      return namedStep(desk, client, move);
    default:
      return undefined;
  }
};

const editStep = (desk: Desk, client: BookClient, move: NetMove): WorkbookStep | undefined => {
  const sheet = sheetNameOf(client, move.sheet);
  const place = { row: move.row, col: move.col };

  switch (move.action) {
    case NetAction.Cells:
      return {
        kind: 'setCells',
        sheet,
        cells: [
          {
            ...place,
            content: { kind: 'value', value: { kind: 'string', value: tokenOf(desk, move.who) } },
          },
        ],
      };
    case NetAction.Formula:
      return {
        kind: 'setCells',
        sheet,
        cells: [
          { ...place, content: { kind: 'formula', ast: parsed(formulaText(client, move), place) } },
        ],
      };
    case NetAction.Lines:
      return {
        kind: move.pick % 2 === 0 ? 'insertLines' : 'deleteLines',
        sheet,
        axis: move.other % 2 === 0 ? 'rows' : 'cols',
        at: move.pick % 5,
        count: 1,
      };
    case NetAction.Format:
      return {
        kind: 'setFormat',
        sheet,
        range: { top: move.row, left: move.col, bottom: move.row + 1, right: move.col },
        format: FORMATS[move.pick % FORMATS.length] ?? '@',
      };
    default:
      return sheetStep(desk, client, move);
  }
};

const NETWORK_MOVES: ReadonlyMap<NetAction, (client: BookClient) => unknown> = new Map([
  [NetAction.Send, (client: BookClient) => client.toServer()],
  [NetAction.Receive, (client: BookClient) => client.toClient()],
  [NetAction.Cut, (client: BookClient) => client.cut()],
  [NetAction.Relink, (client: BookClient) => client.relink()],
  [NetAction.Late, (client: BookClient) => client.late()],
  [NetAction.Undo, (client: BookClient) => client.undo()],
  [NetAction.Redo, (client: BookClient) => client.redo()],
]);

const editSteps = (desk: Desk, client: BookClient, move: NetMove): readonly WorkbookStep[] => {
  if (move.action === NetAction.Merge) {
    return mergeSteps(client, move);
  }

  const step = editStep(desk, client, move);

  return step === undefined ? [] : [step];
};

const played = (desk: Desk, move: NetMove): void => {
  const client = clientOf(desk, move.who);
  const network = NETWORK_MOVES.get(move.action);

  if (network !== undefined) {
    network(client);
    return;
  }

  const steps = editSteps(desk, client, move);

  if (steps.length === 0) {
    return;
  }

  client.commit(steps);
};

const pictureOf = (client: BookClient): string => {
  const names: string[] = [];

  client.book.names.forEach((defined) => {
    names.push(
      `${defined.scope?.name ?? ''}!${defined.name}=${printFormula(defined.ast, EN_FORMULAS, ORIGIN)}`,
    );
  });

  return `${client.dump()} names ${JSON.stringify(names.toSorted())}`;
};

const columnsOf = (client: BookClient): string =>
  client.book.sheets.map((sheet) => `${sheet.name}:${columnName(0)}`).join(',');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
});

const renameStep = (from: string, to: string): WorkbookStep => ({ kind: 'renameSheet', from, to });

const rowsStep = (sheet: string): WorkbookStep => ({
  kind: 'insertLines',
  sheet,
  axis: 'rows',
  at: 0,
  count: 1,
});

const nameStep = (name: string, text: string): WorkbookStep => ({
  kind: 'setName',
  name,
  ast: parsed(text, ORIGIN),
});

const trio = (
  seed?: readonly WorkbookStep[],
): readonly [BookNetwork, BookClient, BookClient, BookClient] => {
  const net = createBookNetwork(PEOPLE, seed);
  const [ann, bob, cat] = net.clients;

  if (ann === undefined || bob === undefined || cat === undefined) {
    throw new Error('the network has three clients');
  }
  return [net, ann, bob, cat];
};

const settledPictures = (net: BookNetwork): readonly string[] => {
  net.mend();
  net.settle();

  return net.clients.map(pictureOf);
};

const formulaIn = (sheet: string, text: string): WorkbookStep => ({
  kind: 'setCells',
  sheet,
  cells: [formulaCell(0, 0, text)],
});

const formulaOf = (client: BookClient, name: string): string | undefined => {
  const sheet = client.book.sheet(name);

  return sheet === undefined
    ? undefined
    : createCellEditor(client.book, client.calculator).inputText(sheet, 0, 0);
};

const cellAt = (sheet: string, row: number, col: number, text: string): WorkbookStep => ({
  kind: 'setCells',
  sheet,
  cells: [{ row, col, content: { kind: 'value', value: { kind: 'string', value: text } } }],
});

const rangeAt = (address: string): CellRange => {
  const range = parseRange(address);

  if (range === undefined) {
    throw new Error(`${address} is not a range`);
  }
  return range;
};

const firstSheet = (client: BookClient): Sheet => {
  const sheet = client.book.sheet('Sheet1');

  if (sheet === undefined) {
    throw new Error('Sheet1 is missing');
  }
  return sheet;
};

const tableOf = (client: BookClient, range: string): WorkbookStep =>
  createCellEditor(client.book, client.calculator).tableStep(firstSheet(client), rangeAt(range));

const mergedCells = (client: BookClient, address: string): readonly WorkbookStep[] =>
  mergeCells(client.book, client.calculator, firstSheet(client), [rangeAt(address)]).steps;

const textAt = (client: BookClient, address: string): string => {
  const { top, left } = rangeAt(address);

  return client.text('Sheet1', top, left);
};

const mergesOf = (client: BookClient): readonly string[] =>
  firstSheet(client).layout.merges.map(formatRange);

const tableNames = (client: BookClient): readonly string[] => {
  const names: string[] = [];

  client.book.tables.forEach((table) => {
    names.push(`${table.name}@${String(table.range.left)}`);
  });

  return names.toSorted();
};

const pivotOn = (sheet: string, index: number): readonly WorkbookStep[] => [
  { kind: 'addSheet', name: sheet, index },
  {
    kind: 'setPivot',
    sheet,
    name: 'PivotTable1',
    pivot: {
      anchor: { row: 2, col: 0 },
      definition: {
        source: { kind: 'range', sheet: 'Sheet1', range: { top: 0, left: 0, bottom: 2, right: 0 } },
        rows: [0],
        columns: [],
        filters: [],
        values: [],
        fields: [],
        layout: 'compact',
        rowTotals: true,
        columnTotals: true,
        autofit: true,
        captions: pivotCaptions('en'),
      },
    },
  },
];

const pivotsOf = (client: BookClient): readonly string[] =>
  client.book.sheets.map(
    (sheet) =>
      `${sheet.name}:${client.book.pivots
        .on(sheet)
        .map((pivot) => pivot.name)
        .join(',')}`,
  );

describe('sheets three people rename, remove and bring back at once', () => {
  it('ends with one book for everyone after a sheet is renamed to its own name among renames and new rows', () => {
    const [net, ann, bob, cat] = trio();

    try {
      cat.commit([cellAt('Sheet1', 0, 0, 'cat1')]);
      cat.toServer();
      cat.commit([rowsStep('Sheet1')]);
      ann.commit([renameStep('Sheet1', 'Tab4')]);
      cat.commit([renameStep('Sheet1', 'Tab4')]);
      bob.commit([renameStep('Sheet1', 'Tab1')]);
      bob.toServer();
      cat.commit([renameStep('Tab4', 'Tab1')]);
      bob.toClient();
      bob.commit([renameStep('Tab1', 'Tab1')]);
      cat.commit([cellAt('Tab1', 0, 0, 'cat2')]);
      bob.commit([nameStep('Total', '=Tab1!$A$1:$B$2')]);

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(net.newcomer()).toBe(ann.dump());
    } finally {
      net.close();
    }
  });

  it('ends with one book for everyone after a removed sheet comes back while another renames it and names a range on it', () => {
    const [net, ann, bob, cat] = trio();

    try {
      cat.commit([cellAt('Sheet1', 0, 0, 'cat1')]);
      cat.toServer();
      ann.commit([renameStep('Sheet1', 'Ann')]);
      ann.commit([{ kind: 'addSheet', name: 'Notes', index: 0 }]);
      cat.commit([renameStep('Sheet1', 'Cat')]);
      ann.commit([{ kind: 'removeSheet', name: 'Ann' }]);
      bob.commit([cellAt('Sheet1', 0, 0, 'bob1')]);
      ann.undo();
      cat.commit([nameStep('catName', "='Cat'!$A$1:$B$2")]);
      bob.commit([cellAt('Sheet1', 0, 0, 'bob2')]);

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(net.newcomer()).toBe(ann.dump());
    } finally {
      net.close();
    }
  });
});

describe('cells two people merge at once', () => {
  it('keeps both merges that stand apart and undoes each on its own', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit(mergedCells(ann, 'A1:B2'));
      bob.commit(mergedCells(bob, 'D4:E5'));

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(mergesOf(bob)).toEqual(['A1:B2', 'D4:E5']);

      ann.undo();

      const undone = settledPictures(net);

      expect(undone).toEqual(undone.map(() => undone[0]));
      expect(mergesOf(bob)).toEqual(['D4:E5']);
    } finally {
      net.close();
    }
  });

  it('keeps the merge that reached the server first where two of them meet', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit(mergedCells(ann, 'A1:B2'));
      ann.toServer();
      bob.commit(mergedCells(bob, 'B2:C3'));
      bob.commit(mergedCells(bob, 'E1:F1'));

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(mergesOf(bob)).toEqual(['A1:B2', 'E1:F1']);
      expect(net.newcomer()).toBe(bob.dump());
    } finally {
      net.close();
    }
  });

  it('takes one merge apart while someone else merges other cells and inserts a row above', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit(mergedCells(ann, 'A3:B4'));
      ann.commit(mergedCells(ann, 'D3:E4'));
      net.settle();
      ann.commit(unmergeCells(firstSheet(ann), [rangeAt('A3:B4')]));
      bob.commit(mergedCells(bob, 'G3:H4'));
      bob.commit([{ kind: 'insertLines', sheet: 'Sheet1', axis: 'rows', at: 0, count: 1 }]);

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(mergesOf(ann)).toEqual(['D4:E5', 'G4:H5']);
    } finally {
      net.close();
    }
  });
});

describe('cells under a merge that did not go through', () => {
  it('keeps the values of the refused merge and lets the others clear theirs', () => {
    const [net, ann, bob] = trio();
    const texts = () => ['B2', 'B3', 'C3', 'E1', 'F1'].map((address) => textAt(ann, address));

    try {
      ann.commit([
        cellAt('Sheet1', 2, 1, 'b3'),
        cellAt('Sheet1', 2, 2, 'c3'),
        cellAt('Sheet1', 0, 5, 'f1'),
      ]);

      net.settle();
      ann.commit(mergedCells(ann, 'A1:B2'));
      ann.toServer();
      bob.commit(mergedCells(bob, 'B2:C3'));
      bob.commit(mergedCells(bob, 'E1:F1'));

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(mergesOf(ann)).toEqual(['A1:B2', 'E1:F1']);
      expect(texts()).toEqual(['', 'b3', 'c3', 'f1', '']);

      bob.undo();
      bob.undo();

      const undone = settledPictures(net);

      expect(undone).toEqual(undone.map(() => undone[0]));
      expect(mergesOf(ann)).toEqual(['A1:B2']);
      expect(texts()).toEqual(['', 'b3', 'c3', '', 'f1']);

      bob.redo();
      bob.redo();

      const redone = settledPictures(net);

      expect(redone).toEqual(redone.map(() => redone[0]));
      expect(mergesOf(ann)).toEqual(['A1:B2', 'E1:F1']);
      expect(texts()).toEqual(['', 'b3', 'c3', 'f1', '']);
    } finally {
      net.close();
    }
  });

  it('gives back by undo the value next to a wider merge of someone else that was refused', () => {
    const [net, ann, bob] = trio();
    const texts = () => ['B1', 'C1', 'D1'].map((address) => textAt(ann, address));

    try {
      ann.commit([
        cellAt('Sheet1', 0, 1, 'b1'),
        cellAt('Sheet1', 0, 2, 'c1'),
        cellAt('Sheet1', 0, 3, 'd1'),
      ]);

      net.settle();
      ann.commit(mergedCells(ann, 'C1:D1'));
      ann.toServer();
      bob.commit(mergedCells(bob, 'B1:D1'));
      net.settle();

      const merged = [mergesOf(ann), texts()];

      ann.undo();

      const pictures = settledPictures(net);

      expect(merged).toEqual([['C1:D1'], ['b1', 'c1', '']]);
      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect([mergesOf(ann), texts()]).toEqual([[], ['b1', 'c1', 'd1']]);
    } finally {
      net.close();
    }
  });

  it('keeps the value left of a merge whose other column someone else has removed', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit([cellAt('Sheet1', 0, 1, 'one'), cellAt('Sheet1', 0, 2, 'three')]);
      net.settle();
      ann.commit([{ kind: 'deleteLines', sheet: 'Sheet1', axis: 'cols', at: 1, count: 1 }]);
      ann.toServer();
      bob.commit(mergedCells(bob, 'B1:C1'));

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect([mergesOf(ann), textAt(ann, 'B1')]).toEqual([[], 'three']);
    } finally {
      net.close();
    }
  });

  it('leaves apart by undo the cells someone else has taken apart since', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit(mergedCells(ann, 'A1:B5'));
      ann.commit([{ kind: 'deleteLines', sheet: 'Sheet1', axis: 'rows', at: 3, count: 2 }]);
      net.settle();
      bob.commit(unmergeCells(firstSheet(bob), [rangeAt('A1:B3')]));
      bob.commit([cellAt('Sheet1', 1, 1, 'bob')]);
      net.settle();
      ann.undo();

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(mergesOf(bob)).toEqual([]);
      expect(textAt(bob, 'B2')).toBe('bob');
    } finally {
      net.close();
    }
  });

  it('leaves by undo the same cells someone else has merged or taken apart too', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit(mergedCells(ann, 'A1:B2'));
      net.settle();
      ann.commit(unmergeCells(firstSheet(ann), [rangeAt('A1:B2')]));
      bob.commit(unmergeCells(firstSheet(bob), [rangeAt('A1:B2')]));
      ann.commit(mergedCells(ann, 'D1:E2'));
      bob.commit(mergedCells(bob, 'D1:E2'));
      net.settle();
      ann.undo();
      ann.undo();

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(mergesOf(bob)).toEqual(['D1:E2']);
    } finally {
      net.close();
    }
  });
});

describe('whole columns merged among the edits of someone else', () => {
  it('carries the value down with the merge when a row appears above it meanwhile', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit([cellAt('Sheet1', 2, 1, 'first'), cellAt('Sheet1', 9, 2, 'gone')]);
      net.settle();
      bob.commit([{ kind: 'insertLines', sheet: 'Sheet1', axis: 'rows', at: 0, count: 2 }]);
      bob.toServer();
      ann.commit(mergedCells(ann, 'B1:C1048576'));

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(mergesOf(bob)).toEqual(['B3:C1048576']);
      expect([textAt(bob, 'B3'), textAt(bob, 'B5'), textAt(bob, 'C12')]).toEqual(['first', '', '']);
      expect(net.newcomer()).toBe(bob.dump());
    } finally {
      net.close();
    }
  });

  it('takes the merge apart by undo after someone else inserted a row', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit([cellAt('Sheet1', 2, 1, 'first'), cellAt('Sheet1', 9, 2, 'gone')]);
      ann.commit(mergedCells(ann, 'B1:C1048576'));
      ann.commit([{ kind: 'insertLines', sheet: 'Sheet1', axis: 'rows', at: 0, count: 2 }]);
      net.settle();
      bob.commit([{ kind: 'insertLines', sheet: 'Sheet1', axis: 'rows', at: 9, count: 1 }]);
      net.settle();
      ann.undo();
      net.settle();

      const merged = mergesOf(bob);

      ann.undo();

      const pictures = settledPictures(net);

      expect(merged).toEqual(['B1:C1048576']);
      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(mergesOf(bob)).toEqual([]);
      expect([textAt(bob, 'B3'), textAt(bob, 'C11')]).toEqual(['first', 'gone']);
    } finally {
      net.close();
    }
  });
});

describe('rows an undo brings back among the edits of someone else', () => {
  it('returns the deleted value above the one written into its place since', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit([
        cellAt('Sheet1', 0, 1, 'r1'),
        cellAt('Sheet1', 1, 1, 'r2'),
        cellAt('Sheet1', 2, 1, 'r3'),
        cellAt('Sheet1', 3, 1, 'r4'),
      ]);

      ann.commit([{ kind: 'deleteLines', sheet: 'Sheet1', axis: 'rows', at: 1, count: 1 }]);
      net.settle();
      bob.commit([cellAt('Sheet1', 1, 1, 'bob')]);
      net.settle();
      ann.undo();

      const pictures = settledPictures(net);
      const texts = ['B1', 'B2', 'B3', 'B4'].map((address) => textAt(bob, address));

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(texts).toEqual(['r1', 'r2', 'bob', 'r4']);
    } finally {
      net.close();
    }
  });

  it('returns the merged cells of the deleted rows when others in their place were taken apart', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit(mergedCells(ann, 'A1:B2'));
      ann.commit(mergedCells(ann, 'A3:B4'));
      ann.commit([{ kind: 'deleteLines', sheet: 'Sheet1', axis: 'rows', at: 0, count: 2 }]);
      net.settle();
      bob.commit(unmergeCells(firstSheet(bob), [rangeAt('A1:B2')]));
      net.settle();
      ann.undo();

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(mergesOf(bob)).toEqual(['A1:B2']);
    } finally {
      net.close();
    }
  });
});

describe('names two people give at once', () => {
  it('keeps both sheets two people add under one automatic name, the later under the next name', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit([
        { kind: 'addSheet', name: 'Sheet2', index: 1 },
        cellAt('Sheet2', 0, 0, 'ANN budget'),
      ]);

      bob.commit([
        { kind: 'addSheet', name: 'Sheet2', index: 1 },
        cellAt('Sheet2', 0, 1, 'BOB notes'),
        cellAt('Sheet2', 0, 0, 'BOB title'),
      ]);

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(bob.book.sheets.map((sheet) => sheet.name)).toEqual(['Sheet1', 'Sheet3', 'Sheet2']);
      expect([bob.text('Sheet2', 0, 0), bob.text('Sheet2', 0, 1)]).toEqual(['ANN budget', '']);

      expect([bob.text('Sheet3', 0, 0), bob.text('Sheet3', 0, 1)]).toEqual([
        'BOB title',
        'BOB notes',
      ]);

      bob.undo();

      const undone = settledPictures(net);

      expect(undone).toEqual(undone.map(() => undone[0]));
      expect(ann.book.sheets.map((sheet) => sheet.name)).toEqual(['Sheet1', 'Sheet2']);
      expect(ann.text('Sheet2', 0, 0)).toBe('ANN budget');
    } finally {
      net.close();
    }
  });

  it('gives a sheet renamed to a name someone else took at once the next name', () => {
    const [net, ann, bob] = trio([
      { kind: 'addSheet', name: 'Sheet1', index: 0, key: 'main' },
      { kind: 'addSheet', name: 'Other', index: 1, key: 'other' },
    ]);

    try {
      ann.commit([renameStep('Sheet1', 'Plan')]);
      bob.commit([renameStep('Other', 'Plan'), cellAt('Plan', 0, 0, 'BOB plan')]);

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(bob.book.sheets.map((sheet) => sheet.name)).toEqual(['Plan', 'Plan2']);
      expect([bob.text('Plan', 0, 0), bob.text('Plan2', 0, 0)]).toEqual(['', 'BOB plan']);
    } finally {
      net.close();
    }
  });

  it('keeps both pivots two people insert at once, each on its own sheet', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit([cellAt('Sheet1', 0, 0, 'Region'), cellAt('Sheet1', 1, 0, 'North')]);
      net.settle();
      ann.commit(pivotOn('Pivot 1', 1));
      bob.commit(pivotOn('Pivot 1', 1));

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(pivotsOf(bob)).toEqual(['Sheet1:', 'Pivot 2:PivotTable1', 'Pivot 1:PivotTable1']);
      expect(pivotsOf(ann)).toEqual(pivotsOf(bob));
    } finally {
      net.close();
    }
  });

  it('keeps both tables two people make under one automatic name and the formulas of each on its own', () => {
    const [net, ann, bob] = trio();

    try {
      ann.commit([
        cellAt('Sheet1', 0, 0, 'Item'),
        cellAt('Sheet1', 0, 1, 'Sum'),
        cellAt('Sheet1', 0, 3, 'Item'),
        cellAt('Sheet1', 0, 4, 'Sum'),
      ]);

      net.settle();
      ann.commit([tableOf(ann, 'A1:B3')]);
      bob.commit([tableOf(bob, 'D1:E3')]);

      bob.commit([
        {
          kind: 'setCells',
          sheet: 'Sheet1',
          cells: [formulaCell(5, 4, '=ROWS(Table1[Sum])')],
        },
      ]);

      const pictures = settledPictures(net);

      expect(pictures).toEqual(pictures.map(() => pictures[0]));
      expect(tableNames(bob)).toEqual(['Table1@0', 'Table2@3']);
      expect(bob.text('Sheet1', 5, 4)).toBe('=ROWS(Table2[Sum])');

      bob.undo();
      bob.undo();

      const undone = settledPictures(net);

      expect(undone).toEqual(undone.map(() => undone[0]));
      expect(tableNames(ann)).toEqual(['Table1@0']);
    } finally {
      net.close();
    }
  });
});

describe('a reference across sheets two people change at once', () => {
  it('comes back by undo over the sheets that are still there', () => {
    const [net, ann, bob] = trio();

    try {
      for (const name of ['Sheet2', 'Sheet3', 'Sheet4']) {
        ann.commit([{ kind: 'addSheet', name, index: ann.book.sheets.length }]);
      }

      ann.commit([formulaIn('Sheet4', '=SUM(Sheet1:Sheet3!B2)')]);
      net.settle();
      bob.commit([cellAt('Sheet4', 0, 0, 'typed over')]);
      ann.commit([{ kind: 'removeSheet', name: 'Sheet3' }]);
      net.settle();
      bob.undo();
      net.settle();

      expect(net.clients.map((client) => formulaOf(client, 'Sheet4'))).toEqual(
        net.clients.map(() => '=SUM(Sheet1:Sheet2!B2)'),
      );
    } finally {
      net.close();
    }
  });

  it('keeps a formula someone else narrowed when a removed end comes back', () => {
    const [net, ann, bob] = trio();

    try {
      for (const name of ['Sheet2', 'Sheet3', 'Sheet4']) {
        ann.commit([{ kind: 'addSheet', name, index: ann.book.sheets.length }]);
      }

      ann.commit([formulaIn('Sheet4', '=SUM(Sheet1:Sheet3!B2)')]);
      net.settle();
      bob.commit([{ kind: 'removeSheet', name: 'Sheet1' }]);
      net.settle();
      ann.commit([{ kind: 'removeSheet', name: 'Sheet3' }]);
      net.settle();
      bob.undo();
      net.settle();

      expect(net.clients.map((client) => formulaOf(client, 'Sheet4'))).toEqual(
        net.clients.map(() => '=SUM(Sheet1:Sheet2!B2)'),
      );
    } finally {
      net.close();
    }
  });
});

describe('a book three people change over a random network', () => {
  it(
    'ends the same for everyone and for a newcomer after cells, lines, sheets, names, merges, undo and lost connections',
    () => {
      fc.assert(
        fc.property(
          fc.boolean(),
          fc.array(NET_MOVE, { minLength: FEWEST_MOVES, maxLength: MOVES, size: 'max' }),
          (shared, moves) => {
            const desk: Desk = { net: createBookNetwork(PEOPLE), shared, made: 0 };

            try {
              moves.forEach((move) => {
                played(desk, move);
              });

              desk.net.mend();
              desk.net.settle();

              const pictures = desk.net.clients.map(pictureOf);

              expect(desk.net.clients.map((client) => client.status().kind)).toEqual(
                PEOPLE.map(() => 'online'),
              );

              expect(pictures).toEqual(pictures.map(() => pictures[0]));
              expect(desk.net.newcomer()).toBe(clientOf(desk, 0).dump());
              expect(columnsOf(clientOf(desk, 0))).toBe(columnsOf(clientOf(desk, 1)));
            } finally {
              desk.net.close();
            }
          },
        ),
        { numRuns: RUNS },
      );
    },
    PROPERTY_TIMEOUT,
  );
});
