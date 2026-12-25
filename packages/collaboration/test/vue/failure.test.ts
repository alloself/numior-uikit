import { renderToString } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { CollabFailure } from '../../src';
import { NuiCollabFailure } from '../../src/vue';
import { documentOf } from './comments-adapter';
import { SessionDriver } from './session-driver';

const SERVER_BLOCKS: readonly string[] = ['p0', 'p1'];

let session: SessionDriver | undefined;

const opened = async (): Promise<SessionDriver> => {
  session = await SessionDriver.mount();
  return session;
};

afterEach(() => {
  session?.unmount();
  session = undefined;
});

describe('a shared document that stopped syncing', () => {
  it('closes for writing and says why when the server refuses a change', async () => {
    const shared: SessionDriver = await opened();

    await shared.welcome(documentOf('one', 'two'), 4);
    await shared.insert('X', 2);

    expect(shared.alert).toBeUndefined();
    expect(shared.writable).toBe(true);

    await shared.refuseChange(4);

    expect(shared.alert).toContain('Your changes are no longer sent');
    expect(shared.alert).toContain('The server did not accept one of your changes.');
    expect(shared.alert).toContain('1 change of yours was not sent');
    expect(shared.writable).toBe(false);
    expect(shared.text).toContain('oXne');
  });

  it('opens the document from the server again without the refused change', async () => {
    const shared: SessionDriver = await opened();

    await shared.welcome(documentOf('one', 'two'), 4);
    await shared.insert('X', 2);
    await shared.refuseChange(4);
    await shared.openAgain();

    expect(shared.alert).toBeUndefined();
    expect(shared.text).toContain('oXne');
    expect(shared.writable).toBe(false);

    await shared.welcome(documentOf('one', 'two', 'three'), 6);

    expect(shared.helloVersions).toEqual([null, null]);
    expect(shared.text).toBe('onetwothree');
    expect(shared.writable).toBe(true);
  });

  it('gives a block made after opening the document again an id no block of this session had', async () => {
    const shared: SessionDriver = await opened();

    await shared.welcome(documentOf('one', 'two'), 4);
    await shared.split(2);

    const made = shared.blockIds.filter((id) => !SERVER_BLOCKS.includes(id));

    await shared.refuseChange(4);
    await shared.openAgain();
    await shared.welcome(documentOf('one', 'two'), 4);
    await shared.split(2);

    const remade = shared.blockIds.filter((id) => !SERVER_BLOCKS.includes(id));

    expect([made.length, remade.length]).toEqual([1, 1]);
    expect(remade).not.toEqual(made);
  });

  it('offers no way back when the page is older than the document', async () => {
    const shared: SessionDriver = await opened();

    await shared.refusePage();

    expect(shared.alert).toContain('Reload the page.');
    expect(shared.alert).toContain('The document is read-only until you open it again.');
    expect(shared.offersToOpenAgain).toBe(false);
  });

  it('shows the unsent changes to someone who was away for too long', async () => {
    const shared: SessionDriver = await opened();

    await shared.welcome(documentOf('one', 'two'), 4);
    await shared.insert('X', 2);
    await shared.outlive();

    expect(shared.alert).toContain('You were away for too long');
    expect(shared.alert).toContain('1 change of yours was not sent');
    expect(shared.writable).toBe(false);
    expect(shared.text).toContain('oXne');

    await shared.openAgain();
    await shared.welcome(documentOf('one', 'two', 'three'), 9);

    expect(shared.alert).toBeUndefined();
    expect(shared.text).toBe('onetwothree');
    expect(shared.writable).toBe(true);
  });

  it('opens the document again by itself when nothing was left unsent', async () => {
    const shared: SessionDriver = await opened();

    await shared.welcome(documentOf('one', 'two'), 4);
    await shared.outlive();

    expect(shared.alert).toBeUndefined();
    expect(shared.text).toBe('onetwo');
    expect(shared.writable).toBe(false);

    await shared.welcome(documentOf('one', 'two', 'three'), 9);

    expect(shared.helloVersions).toEqual([null, 4, null]);
    expect(shared.text).toBe('onetwothree');
    expect(shared.writable).toBe(true);
  });

  it('leaves the document in place while someone fills in a field', async () => {
    const shared: SessionDriver = await opened();

    await shared.welcome(documentOf('one', 'two'), 4);
    shared.fillField('A long comment');
    await shared.outlive();

    expect(shared.alert).toContain('You were away for too long');
    expect(shared.offersToOpenAgain).toBe(true);
    expect(shared.text).toBe('onetwo');
  });

  it('asks before it opens again a document whose server forgets at once what it has sent', async () => {
    const shared: SessionDriver = await opened();

    await shared.welcome(documentOf('one', 'two'), 4);
    await shared.forgetAtOnce();

    expect(shared.alert).toContain('The server sent a reply this page could not read.');
    expect(shared.helloVersions).toEqual([null]);
  });

  it('renders the message on the server', async () => {
    const html = await renderToString(NuiCollabFailure, {
      props: { failure: { reason: CollabFailure.Document, unsent: 3 } },
    });

    expect(html).toContain('A change made by someone else did not fit your copy.');
    expect(html).toContain('3 changes of yours were not sent');
  });
});
