import { sortBy, sum } from 'lodash-es';
import type { Sample } from './scale.types.ts';

const ROUNDS = 6000;

const read = (cells: Float64Array, index: number): number => cells[index] ?? 0;

const normalEquations = (samples: readonly Sample[], size: number, ridge: number): Float64Array => {
  const width = size + 1;
  const cells = new Float64Array(size * width);
  let total = 0;

  for (const sample of samples) {
    const weight = sample.weight ** 2;

    total += weight;

    for (const [row, left] of sample.row.entries()) {
      for (const [column, right] of sample.row.entries()) {
        cells[row * width + column] = read(cells, row * width + column) + weight * left * right;
      }

      cells[row * width + size] = read(cells, row * width + size) + weight * left * sample.target;
    }
  }

  for (let index = 0; index < size; index += 1) {
    cells[index * width + index] = read(cells, index * width + index) + ridge * total;
  }

  return cells;
};

const pivotOf = (cells: Float64Array, size: number, column: number): number => {
  const width = size + 1;
  let best = column;

  for (let row = column + 1; row < size; row += 1) {
    const smaller =
      Math.abs(read(cells, row * width + column)) <= Math.abs(read(cells, best * width + column));

    if (smaller) {
      continue;
    }

    best = row;
  }

  return best;
};

const swapRows = (cells: Float64Array, width: number, one: number, two: number): void => {
  for (let column = 0; column < width; column += 1) {
    const held = read(cells, one * width + column);

    cells[one * width + column] = read(cells, two * width + column);
    cells[two * width + column] = held;
  }
};

const clearColumn = (cells: Float64Array, size: number, column: number): void => {
  const width = size + 1;

  for (let row = 0; row < size; row += 1) {
    if (row === column) {
      continue;
    }

    const factor = read(cells, row * width + column) / read(cells, column * width + column);

    for (let at = column; at < width; at += 1) {
      cells[row * width + at] =
        read(cells, row * width + at) - factor * read(cells, column * width + at);
    }
  }
};

export const leastSquares = (samples: readonly Sample[], size: number, ridge: number): number[] => {
  const width = size + 1;
  const cells = normalEquations(samples, size, ridge);

  for (let column = 0; column < size; column += 1) {
    swapRows(cells, width, column, pivotOf(cells, size, column));
    clearColumn(cells, size, column);
  }

  return Array.from(
    { length: size },
    (_, index) => read(cells, index * width + size) / read(cells, index * width + index),
  );
};

const inner = (one: readonly number[], two: readonly number[]): number =>
  one.reduce((total, value, index) => total + value * (two[index] ?? 0), 0);

const ontoSimplex = (values: readonly number[]): number[] => {
  let running = 0;
  let shift = 0;

  for (const [index, value] of sortBy(values, (entry) => -entry).entries()) {
    running += value;

    const candidate = (running - 1) / (index + 1);

    if (value - candidate <= 0) {
      continue;
    }

    shift = candidate;
  }

  return values.map((value) => Math.max(0, value - shift));
};

export const convexShares = (
  columns: readonly (readonly number[])[],
  target: readonly number[],
): number[] => {
  const gram = columns.map((one) => columns.map((two) => inner(one, two)));
  const pull = columns.map((one) => inner(one, target));
  const rate = 1 / sum(gram.map((line, index) => line[index] ?? 0));
  let shares = columns.map(() => 1 / columns.length);
  let ahead = shares;
  let pace = 1;

  for (let round = 0; round < ROUNDS; round += 1) {
    const stepped = ontoSimplex(
      ahead.map(
        (value, index) => value - rate * (inner(gram[index] ?? [], ahead) - (pull[index] ?? 0)),
      ),
    );

    const nextPace = (1 + Math.sqrt(1 + 4 * pace * pace)) / 2;
    const carry = (pace - 1) / nextPace;
    const held = shares;

    ahead = stepped.map((value, index) => value + carry * (value - (held[index] ?? 0)));
    shares = stepped;
    pace = nextPace;
  }

  return shares;
};
