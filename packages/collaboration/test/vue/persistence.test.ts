import { StepKind } from '@numior/editor-core';
import { describe, expect, it } from 'vite-plus/test';
import {
  ClientMessageKind,
  CollabBlockKind,
  CollabFailure,
  CollabRestoreKind,
  type CollabBlocked,
} from '../../src';
import { fakeAlternativesAdapter, lostValue } from './alternatives-adapter';
import { fakeHistoryAdapter } from './history-adapter';
import { createPersistenceDriver, headingSnapshot, snapshotOfFixture } from './persistence-driver';

const RESTORED = {
  kind: CollabRestoreKind.Ready,
  clientId: 'saved',
  version: 5,
  snapshot: snapshotOfFixture(),
  pending: [],
  alternatives: [],
};

const BLOCKED: CollabBlocked = {
  kind: CollabRestoreKind.Blocked,
  version: 5,
  snapshot: snapshotOfFixture(),
  report: {
    blocks: [{ kind: CollabBlockKind.Version, subject: 'schema', stored: 1, current: 2 }],
    unsent: 3,
  },
};

const LOST = lostValue({ clientId: 'other', author: undefined });

describe('useCollabEditor with persistence', () => {
  it('connects at once when nothing was saved', async () => {
    const driver = createPersistenceDriver(undefined);

    await driver.loaded();

    expect(driver.opened()).toBe(1);
    expect(driver.collab().ready.value).toBe(false);
  });

  it('shows the saved document before any connection', async () => {
    const driver = createPersistenceDriver(RESTORED);

    await driver.loaded();

    expect(driver.collab().ready.value).toBe(true);
    expect(driver.opened()).toBe(0);
  });

  it('says hello with the saved version and client once the editor is there', async () => {
    const driver = createPersistenceDriver(RESTORED);

    await driver.loaded();
    await driver.mountEditor();

    expect(driver.sent().at(0)).toMatchObject({
      kind: ClientMessageKind.Hello,
      clientId: 'saved',
      version: 5,
    });
  });

  it('reads the document from the server when the copy is older than what the server keeps', async () => {
    const driver = createPersistenceDriver(RESTORED);

    await driver.loaded();
    await driver.mountEditor();
    await driver.outlive();

    expect(driver.collab().failure.value).toBeUndefined();
    expect(driver.collab().ready.value).toBe(true);

    expect(driver.sent().filter(({ kind }) => kind === ClientMessageKind.Hello)).toMatchObject([
      { version: 5 },
      { version: null },
    ]);
  });

  it('keeps such a copy on the screen while it holds unsent edits', async () => {
    const driver = createPersistenceDriver({
      ...RESTORED,
      snapshot: headingSnapshot(),
      pending: [{ kind: StepKind.Attrs, pos: 0, attrs: { level: 2 } }],
    });

    await driver.loaded();
    await driver.mountEditor();
    await driver.outlive();

    expect(driver.collab().failure.value).toEqual({ reason: CollabFailure.Outdated, unsent: 1 });
    expect(driver.collab().readOnly.value).toBe(true);
    expect(driver.opened()).toBe(1);
  });

  it('turns read-only and reports when the saved document cannot be read', async () => {
    const driver = createPersistenceDriver({ ...RESTORED, snapshot: { root: 'nothing' } });

    await driver.loaded();

    expect(driver.collab().readOnly.value).toBe(true);
    expect(driver.collab().report.value?.blocks).toEqual([{ kind: CollabBlockKind.Damaged }]);
    expect(driver.closed()).toBe(1);
  });

  it('shows a blocked local copy without any connection', async () => {
    const driver = createPersistenceDriver(BLOCKED);

    await driver.loaded();

    expect(driver.collab().ready.value).toBe(true);
    expect(driver.collab().readOnly.value).toBe(true);
    expect(driver.collab().report.value).toEqual(BLOCKED.report);
    expect(driver.opened()).toBe(0);
  });

  it('reads a blocked document from the server when the copy is unreadable', async () => {
    const driver = createPersistenceDriver({ ...BLOCKED, snapshot: undefined });

    await driver.loaded();

    expect(driver.collab().readOnly.value).toBe(true);
    expect(driver.closed()).toBe(1);
    expect(driver.opened()).toBe(1);
  });

  it('stays writable with a healthy copy', async () => {
    const driver = createPersistenceDriver(RESTORED);

    await driver.loaded();

    expect(driver.collab().readOnly.value).toBe(false);
    expect(driver.collab().report.value).toBeUndefined();
  });

  it('brings saved overwritten values back with the document', async () => {
    const driver = createPersistenceDriver({ ...RESTORED, alternatives: [LOST] });

    await driver.loaded();

    expect(driver.collab().alternatives.list.value).toEqual([LOST]);
  });

  it('puts a value back into the node it came from and forgets it', async () => {
    const driver = createPersistenceDriver({
      ...RESTORED,
      snapshot: headingSnapshot(),
      alternatives: [LOST],
    });

    await driver.loaded();
    await driver.mountEditor();
    driver.putBack(LOST);

    expect(driver.headingLevel()).toBe(3);
    expect(driver.collab().alternatives.list.value).toEqual([]);
    expect(driver.forgotten()).toEqual([LOST]);
  });

  it('forgets a value whose node is gone', async () => {
    const stray = { ...LOST, nodeId: 'gone' };

    const driver = createPersistenceDriver({
      ...RESTORED,
      snapshot: headingSnapshot(),
      alternatives: [stray],
    });

    await driver.loaded();
    await driver.mountEditor();
    driver.putBack(stray);

    expect(driver.headingLevel()).toBe(1);
    expect(driver.collab().alternatives.list.value).toEqual([]);
  });

  it('forgets a value the schema does not accept and keeps the document', async () => {
    const wrong = lostValue({ value: 'third' });

    const driver = createPersistenceDriver({
      ...RESTORED,
      snapshot: headingSnapshot(),
      alternatives: [wrong],
    });

    await driver.loaded();
    await driver.mountEditor();
    driver.putBack(wrong);

    expect(driver.headingLevel()).toBe(1);
    expect(driver.collab().alternatives.list.value).toEqual([]);
  });

  it('shares saved overwritten values through the history adapter', async () => {
    const known = lostValue({ version: 2 });
    const alternatives = fakeAlternativesAdapter([known]);

    const driver = createPersistenceDriver(
      { ...RESTORED, alternatives: [LOST] },
      { ...fakeHistoryAdapter(), alternatives },
    );

    await driver.loaded();
    await driver.mountEditor();
    await driver.welcome();

    expect(driver.collab().alternatives.list.value).toEqual([LOST, known]);
    expect(alternatives.stored()).toEqual([known.id, LOST.id]);
    expect(driver.forgotten()).toEqual([LOST]);
  });

  it('does not put a value into a document that cannot be edited', async () => {
    const saved = { ...RESTORED, snapshot: headingSnapshot(), alternatives: [LOST] };
    const viewer = createPersistenceDriver(saved);
    const blocked = createPersistenceDriver(BLOCKED);

    await viewer.loaded();
    await viewer.mountEditor(false);
    await blocked.loaded();
    viewer.putBack(LOST);

    expect(viewer.collab().alternatives.canApply.value).toBe(false);
    expect(viewer.collab().alternatives.list.value).toEqual([LOST]);
    expect(viewer.forgotten()).toEqual([]);
    expect(blocked.collab().alternatives.canApply.value).toBe(false);
  });

  it('keeps a value for later while the document is not open yet', async () => {
    const driver = createPersistenceDriver({
      ...RESTORED,
      snapshot: headingSnapshot(),
      alternatives: [LOST],
    });

    await driver.loaded();
    driver.putBack(LOST);

    expect(driver.collab().alternatives.list.value).toEqual([LOST]);

    await driver.mountEditor();
    driver.putBack(LOST);

    expect(driver.headingLevel()).toBe(3);
    expect(driver.collab().alternatives.list.value).toEqual([]);
  });

  it('releases the storage on unmount', async () => {
    const driver = createPersistenceDriver(undefined);

    await driver.loaded();
    driver.unmount();

    expect(driver.closed()).toBe(1);
  });
});
