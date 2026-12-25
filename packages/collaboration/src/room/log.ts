import type { WireStep } from '../protocol/protocol.types.ts';

export interface LoggedBatch {
  readonly version: number;
  readonly clientId: string;
  readonly steps: readonly WireStep[];
  readonly sent?: number | undefined;
}

export interface StepLog {
  readonly version: () => number;
  readonly reaches: (from: number) => boolean;
  readonly append: (steps: readonly WireStep[], clientId: string, sent: number) => void;
  readonly batchesSince: (from: number) => readonly LoggedBatch[] | undefined;
}

interface TimedBatch extends LoggedBatch {
  readonly at: number;
}

interface Group extends LoggedBatch {
  readonly steps: WireStep[];
  sent: number | undefined;
}

const firstAfter = (batches: readonly LoggedBatch[], from: number): number => {
  let low = 0;
  let high = batches.length;

  while (low < high) {
    const middle = (low + high) >> 1;
    const batch = batches[middle];

    if (batch !== undefined && batch.version + batch.steps.length <= from) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
};

const cutAt = (batch: LoggedBatch, from: number): LoggedBatch =>
  batch.version >= from
    ? batch
    : {
        version: from,
        clientId: batch.clientId,
        steps: batch.steps.slice(from - batch.version),
      };

const grouped = (batches: readonly LoggedBatch[], from: number): readonly LoggedBatch[] => {
  const groups: Group[] = [];

  for (const batch of batches) {
    const { version, clientId, steps, sent } = cutAt(batch, from);
    const last = groups.at(-1);

    if (last?.clientId !== clientId) {
      groups.push({ version, clientId, steps: [...steps], sent });
      continue;
    }
    for (const step of steps) {
      last.steps.push(step);
    }

    last.sent = last.sent === undefined || sent === undefined ? undefined : last.sent + sent;
  }
  return groups;
};

export const createStepLog = (keep: number): StepLog => {
  const batches: TimedBatch[] = [];
  let version = 0;

  const forget = (): void => {
    const until = performance.now() - keep;

    const kept = batches.findIndex(({ at }) => !(at <= until));

    batches.splice(0, kept === -1 ? batches.length : kept);
  };

  const reaches = (from: number): boolean => {
    forget();
    return from >= (batches[0]?.version ?? version);
  };

  return {
    version: () => version,
    reaches,
    append: (steps, clientId, sent) => {
      if (steps.length === 0) {
        return;
      }

      forget();
      batches.push({ version, clientId, steps, sent, at: performance.now() });
      version += steps.length;
    },
    batchesSince: (from) =>
      reaches(from) ? grouped(batches.slice(firstAfter(batches, from)), from) : undefined,
  };
};
