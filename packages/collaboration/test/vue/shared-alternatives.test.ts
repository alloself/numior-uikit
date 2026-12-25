import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { AlternativeEventKind, type AlternativesAdapter, type CollabAlternative } from '../../src';
import { sharedAlternatives } from '../../src/vue/shared-alternatives';
import { fakeAlternativesAdapter, lostValue } from './alternatives-adapter';

type Shared = ReturnType<typeof sharedAlternatives>;

interface Opened {
  readonly shared: Shared;
  readonly forgotten: readonly CollabAlternative[];
  readonly found: (...alternatives: readonly CollabAlternative[]) => void;
  readonly confirm: (isConfirmed: boolean) => void;
}

const FIRST = lostValue({ version: 3, createdAt: '2026-11-09T10:00:00.000Z' });

const SECOND = lostValue({ version: 5, createdAt: '2026-11-09T11:00:00.000Z' });

const THIRD = lostValue({ version: 7, createdAt: '2026-11-09T12:00:00.000Z' });

const UNLIMITED = new AbortController().signal;

const thrown = (): never => {
  throw new Error('broken adapter');
};

const opened = (adapter?: AlternativesAdapter): Opened => {
  const forgotten: CollabAlternative[] = [];
  let isConfirmed = true;

  const shared = sharedAlternatives({
    doc: 'doc',
    adapter,
    settled: () => isConfirmed,
    forget: (alternative) => {
      forgotten.push(alternative);
    },
  });

  return {
    shared,
    forgotten,
    found: (...alternatives) => {
      shared.keep(alternatives);
      shared.offer();
    },
    confirm: (value) => {
      isConfirmed = value;
      shared.offer();
    },
  };
};

const online = async (adapter: AlternativesAdapter): Promise<Opened> => {
  const view = opened(adapter);

  view.shared.sync();
  await flushPromises();
  return view;
};

const idsOf = (shared: Shared): readonly string[] => shared.list.value.map(({ id }) => id);

describe('overwritten values without a server', () => {
  it('keeps them in the tab, the latest first', () => {
    const { shared, forgotten, found } = opened();

    found(FIRST);
    found(SECOND);

    expect(idsOf(shared)).toEqual([SECOND.id, FIRST.id]);
    expect(forgotten).toEqual([]);
  });

  it('puts the later write of one moment first', () => {
    const { shared, found } = opened();
    const early = lostValue({ version: 3 });
    const late = lostValue({ version: 4 });

    found(early, late);

    expect(idsOf(shared)).toEqual([late.id, early.id]);
  });

  it('forgets a hidden value', () => {
    const { shared, forgotten, found } = opened();

    found(FIRST);
    shared.drop(FIRST);

    expect(idsOf(shared)).toEqual([]);
    expect(forgotten).toEqual([FIRST]);
  });
});

describe('overwritten values on the server', () => {
  it('shows what the server already has', async () => {
    const { shared } = await online(fakeAlternativesAdapter([FIRST]));

    expect(idsOf(shared)).toEqual([FIRST.id]);
  });

  it('hands a new value over and drops the copy of this device', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared, forgotten, found } = await online(adapter);

    found(FIRST);

    expect(idsOf(shared)).toEqual([FIRST.id]);
    expect(forgotten).toEqual([]);

    await flushPromises();

    expect(adapter.stored()).toEqual([FIRST.id]);
    expect(idsOf(shared)).toEqual([FIRST.id]);
    expect(forgotten).toEqual([FIRST]);
  });

  it('hands over what was saved on the device once there is a connection', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared, found } = opened(adapter);

    found(FIRST);
    await flushPromises();

    expect(adapter.added()).toEqual([]);

    shared.sync();
    await flushPromises();

    expect(adapter.stored()).toEqual([FIRST.id]);
  });

  it('waits until the server has taken the edit that won', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared, found, confirm } = await online(adapter);

    confirm(false);
    found(FIRST);
    await flushPromises();

    expect(idsOf(shared)).toEqual([FIRST.id]);
    expect(adapter.added()).toEqual([]);

    confirm(true);
    await flushPromises();

    expect(adapter.stored()).toEqual([FIRST.id]);
  });

  it('sends a value found during a request in the next one', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared, found } = await online(adapter);
    const release = adapter.hold();

    found(FIRST);
    found(SECOND);
    release();
    await flushPromises();

    expect(adapter.added()).toEqual([[FIRST.id], [SECOND.id]]);
    expect(idsOf(shared)).toEqual([SECOND.id, FIRST.id]);
  });

  it('takes a value back when it was hidden before the server answered', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared, found } = await online(adapter);
    const release = adapter.hold();

    found(FIRST);
    shared.drop(FIRST);
    release();
    await flushPromises();

    expect(idsOf(shared)).toEqual([]);
    expect(adapter.stored()).toEqual([]);
  });

  it('does not bring back a value someone took away before it was sent', async () => {
    const adapter = fakeAlternativesAdapter([FIRST]);
    const { shared, forgotten, found } = opened(adapter);

    await adapter.remove('doc', FIRST.id, UNLIMITED);
    found(FIRST);
    shared.sync();
    await flushPromises();

    expect(idsOf(shared)).toEqual([]);
    expect(forgotten).toEqual([FIRST]);
  });

  it('forgets a value found after someone took it away', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared, forgotten, found } = await online(adapter);

    adapter.emit({ kind: AlternativeEventKind.Removed, id: FIRST.id });
    found(FIRST);
    await flushPromises();

    expect(idsOf(shared)).toEqual([]);
    expect(forgotten).toEqual([FIRST]);
    expect(adapter.added()).toEqual([]);
  });

  it('keeps the author the server named', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared, found } = await online(adapter);
    const release = adapter.hold();

    found(lostValue({ author: undefined }));
    adapter.save(FIRST);
    release();
    await flushPromises();

    expect(shared.list.value).toEqual([FIRST]);
  });
});

describe('overwritten values of other participants', () => {
  it('appear and disappear with the events of the server', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared } = await online(adapter);

    adapter.emit({ kind: AlternativeEventKind.Changed, alternative: FIRST });

    expect(idsOf(shared)).toEqual([FIRST.id]);

    adapter.emit({ kind: AlternativeEventKind.Removed, id: FIRST.id });

    expect(idsOf(shared)).toEqual([]);
  });

  it('are not lost when they come during the first request', async () => {
    const adapter = fakeAlternativesAdapter([FIRST]);
    const release = adapter.hold();
    const { shared } = opened(adapter);

    shared.sync();
    adapter.emit({ kind: AlternativeEventKind.Changed, alternative: SECOND });
    adapter.emit({ kind: AlternativeEventKind.Removed, id: FIRST.id });
    release();
    await flushPromises();

    expect(idsOf(shared)).toEqual([SECOND.id]);
  });

  it('are read again with every connection', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared } = await online(adapter);

    adapter.save(FIRST);
    shared.sync();
    await flushPromises();

    expect(idsOf(shared)).toEqual([FIRST.id]);
    expect(adapter.listeners()).toBe(1);
  });

  it('leave the server when someone hides them', async () => {
    const adapter = fakeAlternativesAdapter([FIRST]);
    const { shared } = await online(adapter);

    shared.drop(FIRST);
    await flushPromises();

    expect(adapter.stored()).toEqual([]);
    expect(idsOf(shared)).toEqual([]);
  });

  it('stay hidden while the list is read again', async () => {
    const adapter = fakeAlternativesAdapter([FIRST]);
    const { shared } = await online(adapter);
    const release = adapter.hold();

    shared.sync();
    shared.drop(FIRST);
    release();
    await flushPromises();

    expect(idsOf(shared)).toEqual([]);
    expect(adapter.stored()).toEqual([]);
  });

  it('leave the server with the next connection when hidden without one', async () => {
    const adapter = fakeAlternativesAdapter([FIRST]);
    const { shared } = await online(adapter);

    shared.pause();
    shared.drop(FIRST);
    await flushPromises();

    expect(idsOf(shared)).toEqual([]);
    expect(shared.failed.value).toBe(false);
    expect(adapter.stored()).toEqual([FIRST.id]);

    shared.sync();
    await flushPromises();

    expect(idsOf(shared)).toEqual([]);
    expect(adapter.stored()).toEqual([]);
  });

  it('are left out when a record is not whole', async () => {
    const broken = lostValue({ version: 9, createdAt: 'yesterday' });
    const adapter = fakeAlternativesAdapter([FIRST, broken]);
    const { shared } = await online(adapter);

    adapter.emit({ kind: AlternativeEventKind.Changed, alternative: broken });

    expect(idsOf(shared)).toEqual([FIRST.id]);
    expect(shared.failed.value).toBe(false);
  });

  it('stop coming after the document is closed', async () => {
    const adapter = fakeAlternativesAdapter([FIRST]);
    const release = adapter.hold();
    const { shared, forgotten } = opened(adapter);

    shared.keep([SECOND]);
    shared.sync();
    shared.stop();
    release();
    await flushPromises();

    expect(adapter.listeners()).toBe(0);
    expect(idsOf(shared)).toEqual([SECOND.id]);
    expect(forgotten).toEqual([]);
  });
});

describe('a server that does not answer as it should', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is asked for the list again', async () => {
    const adapter = fakeAlternativesAdapter([FIRST]);
    const { shared } = opened(adapter);

    adapter.refuse('list');
    shared.sync();
    await vi.advanceTimersByTimeAsync(0);

    expect(shared.failed.value).toBe(true);
    expect(idsOf(shared)).toEqual([]);

    adapter.refuse();
    await vi.advanceTimersByTimeAsync(1000);

    expect(shared.failed.value).toBe(false);
    expect(idsOf(shared)).toEqual([FIRST.id]);
  });

  it('gets a refused value again, each time after a longer pause', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared, forgotten, found } = await online(adapter);

    adapter.refuse('add');
    found(FIRST);
    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(1999);

    expect(adapter.added()).toHaveLength(2);
    expect(shared.failed.value).toBe(true);
    expect(idsOf(shared)).toEqual([FIRST.id]);
    expect(forgotten).toEqual([]);

    adapter.refuse();
    await vi.advanceTimersByTimeAsync(1);

    expect(shared.failed.value).toBe(false);
    expect(adapter.stored()).toEqual([FIRST.id]);
  });

  it('gets a refused removal again while the value stays hidden', async () => {
    const adapter = fakeAlternativesAdapter([FIRST, SECOND]);
    const { shared, found } = await online(adapter);

    adapter.refuse('remove');
    shared.drop(FIRST);
    found(THIRD);
    await vi.advanceTimersByTimeAsync(1000);

    expect(shared.failed.value).toBe(true);
    expect(idsOf(shared)).toEqual([THIRD.id, SECOND.id]);
    expect(adapter.stored()).toEqual([FIRST.id, SECOND.id, THIRD.id]);

    adapter.refuse();
    await vi.advanceTimersByTimeAsync(2000);

    expect(shared.failed.value).toBe(false);
    expect(adapter.stored()).toEqual([SECOND.id, THIRD.id]);
  });

  it('is asked again when a request hangs', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared, found } = await online(adapter);
    const release = adapter.hold();

    found(FIRST);
    await vi.advanceTimersByTimeAsync(30_000);

    expect(adapter.added()).toHaveLength(2);
    expect(shared.failed.value).toBe(true);

    release();
    await vi.advanceTimersByTimeAsync(0);

    expect(adapter.stored()).toEqual([FIRST.id]);
    expect(shared.failed.value).toBe(false);
  });

  it('does not break the session when the adapter throws', async () => {
    const { shared, found } = await online({
      ...fakeAlternativesAdapter(),
      subscribe: thrown,
      list: thrown,
    });

    found(FIRST);
    await vi.advanceTimersByTimeAsync(0);

    expect(shared.failed.value).toBe(true);
    expect(idsOf(shared)).toEqual([FIRST.id]);
  });

  it('is left alone without a connection', async () => {
    const adapter = fakeAlternativesAdapter();
    const { shared, found } = await online(adapter);

    adapter.refuse('add');
    found(FIRST);
    await vi.advanceTimersByTimeAsync(0);
    shared.pause();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(adapter.added()).toHaveLength(1);
  });
});
