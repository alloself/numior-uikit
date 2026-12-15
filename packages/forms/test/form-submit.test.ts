import { describe, expect, expectTypeOf, it } from 'vite-plus/test';
import {
  NuiFormError,
  required,
  type FieldFlush,
  type SchemaSubmitHelpers,
  type SubmittedValues,
} from '../src';
import { FORM_ROOT } from '../src/form/form-context';
import { Deferred } from './harness/deferred';
import { FormHarness } from './harness/form';
import { transformSchema, type SchemaValues } from './harness/schema';
import { signupSchema } from './harness/schemas';

type Values = { email: string; password: string };

const filled: Values = { email: 'ann@example.com', password: 'long enough' };

const waitFor = (gate: Deferred, entered?: Deferred) => () => {
  entered?.resolve();
  return gate.promise;
};

const rejectWith = (failure: Error) => () => Promise.reject(failure);

const keepHelpers =
  (sink: SchemaSubmitHelpers<Values, unknown>[], gate?: Deferred, entered?: Deferred) =>
  (_values: SubmittedValues<Values>, helpers: SchemaSubmitHelpers<Values, unknown>) => {
    sink.push(helpers);
    entered?.resolve();
    return gate?.promise;
  };

const saved: Values = { email: 'saved@example.com', password: 'long enough' };

const resetToSaved =
  (sink: SchemaSubmitHelpers<Values, unknown>[], gate: Deferred, entered: Deferred) =>
  (_values: SubmittedValues<Values>, helpers: SchemaSubmitHelpers<Values, unknown>) => {
    helpers.resetForm({ values: saved });
    sink.push(helpers);
    entered.resolve();
    return gate.promise;
  };

const commitNow =
  (value: string): FieldFlush =>
  (commit) => {
    commit(value);
  };

const commitLater =
  (value: string, gate: Deferred, outcome: boolean[]): FieldFlush =>
  async (commit) => {
    await gate.promise;
    outcome.push(commit(value));
  };

const trimmed = (values: SchemaValues) => ({ email: String(values.email).trim() });

describe('submit', () => {
  it('types the submitted values as a deep partial whose list items may be pruned away', () => {
    interface Order {
      title: string;
      due: Date;
      lines: { sku: string; count: number }[];
    }

    expectTypeOf<SubmittedValues<Order>>().toEqualTypeOf<{
      title?: string;
      due?: Date;
      lines?: ({ sku?: string; count?: number } | undefined)[];
    }>();
  });

  it('ignores a second submit while the first is pending and keeps fields editable', async () => {
    const gate = new Deferred();

    const form = FormHarness.mount({
      initialValues: filled,
      fields: ['email', 'password'],
      onSubmit: waitFor(gate),
    });

    const first = form.startSubmit();

    expect((await form.submit()).status).toBe('ignored');
    expect(form.meta.pending).toBe(true);

    await form.type('email', 'bob@example.com');
    gate.resolve();
    expect((await first).status).toBe('submitted');
    expect(form.submissions).toEqual([filled]);
    expect(form.meta.pending).toBe(false);
  });

  it('turns the submitted snapshot into the new baseline and keeps edits made meanwhile dirty', async () => {
    const gate = new Deferred();
    const entered = new Deferred();

    const form = FormHarness.mount({
      initialValues: filled,
      fields: ['email', 'password'],
      onSubmit: waitFor(gate, entered),
    });

    await form.type('password', 'even longer');

    const pending = form.startSubmit();

    await entered.promise;
    await form.type('email', 'bob@example.com');
    gate.resolve();
    await pending;
    await form.settle();
    expect(form.meta.submitted).toBe(true);
    expect(form.dirty('password')).toBe(false);
    expect(form.dirty('email')).toBe(true);
    expect(form.meta.dirty).toBe(true);
  });

  it('shows rejected fields in page order and the rest among form errors', async () => {
    const form = FormHarness.mount({
      initialValues: filled,
      fields: ['email', 'password'],
      onSubmit: rejectWith(
        new NuiFormError({ password: 'Too weak', email: ['Taken'], '': 'Nope' }, 'Try again'),
      ),
    });

    const result = await form.submit();

    expect(result.status).toBe('rejected');
    expect(result.invalid).toEqual(['email', 'password']);
    expect(form.error('email')).toBe('Taken');

    expect(result.formErrors).toEqual([
      { path: undefined, message: 'Nope' },
      { path: undefined, message: 'Try again' },
    ]);
  });

  it('keeps a server error while its value stays the same', async () => {
    const form = FormHarness.mount({
      initialValues: filled,
      schema: signupSchema(),
      fields: ['email', 'password'],
      onSubmit: rejectWith(new NuiFormError({ email: 'Taken' })),
    });

    await form.submit();
    await form.type('password', 'another long one');
    expect(form.error('email')).toBe('Taken');

    await form.type('email', 'bob@example.com');
    expect(form.error('email')).toBeUndefined();
  });

  it('rethrows other errors and lets the user try again', async () => {
    const form = FormHarness.mount({
      initialValues: filled,
      fields: ['email', 'password'],
      onSubmit: rejectWith(new Error('Network down')),
    });

    await expect(form.submit()).rejects.toThrow('Network down');
    expect(form.meta.pending).toBe(false);
    await expect(form.submit()).rejects.toThrow('Network down');
    expect(form.meta.submitCount).toBe(2);
  });

  it('counts every attempt and remembers whether the last one went through', async () => {
    const form = FormHarness.mount({
      initialValues: { email: '', password: '' },
      schema: signupSchema(),
      fields: ['email', 'password'],
    });

    await form.submit();
    expect(form.meta).toMatchObject({ submitCount: 1, submitted: false, valid: false });

    await form.type('email', filled.email);
    await form.type('password', filled.password);
    await form.submit();
    expect(form.meta).toMatchObject({ submitCount: 2, submitted: true, valid: true });
  });

  it('waits for flush hooks and submits the flushed value', async () => {
    const form = FormHarness.mount({
      initialValues: { ...filled, bio: '' },
      fields: ['email', 'password', { path: 'bio', flush: commitNow('<p>Hi</p>') }],
    });

    await form.submit();
    expect(form.submissions).toEqual([{ ...filled, bio: '<p>Hi</p>' }]);
  });

  it('drops a flush that finishes after a reset and aborts that submit', async () => {
    const gate = new Deferred();
    const outcome: boolean[] = [];

    const form = FormHarness.mount({
      initialValues: { ...filled, bio: '' },
      fields: ['email', 'password', { path: 'bio', flush: commitLater('stale', gate, outcome) }],
    });

    const pending = form.startSubmit();

    await form.reset({ values: { ...filled, bio: 'fresh' } });
    gate.resolve();
    expect((await pending).status).toBe('aborted');
    expect(outcome).toEqual([false]);
    expect(form.values).toEqual({ ...filled, bio: 'fresh' });
    expect(form.submissions).toEqual([]);
  });

  it('refuses a guarded commit after an external write to the same field', async () => {
    const form = FormHarness.mount({ initialValues: { ...filled, bio: '' }, fields: ['bio'] });
    const commit = form.field('bio').guard();

    await form.form.setFieldValue('bio', 'external');
    expect(commit('stale')).toBe(false);
    expect(form.values).toMatchObject({ bio: 'external' });
  });

  it('passes the schema output only when nothing failed', async () => {
    const helpers: SchemaSubmitHelpers<Values, unknown>[] = [];

    const form = FormHarness.mount({
      initialValues: { ...filled, email: ' ann@example.com ' },
      schema: transformSchema(() => [], trimmed),
      fields: ['email', 'password'],
      onSubmit: keepHelpers(helpers),
    });

    await form.submit();
    expect(helpers[0]?.output).toEqual({ email: 'ann@example.com' });
    expect(form.submissions).toEqual([{ ...filled, email: ' ann@example.com ' }]);
  });

  it('aborts the signal of a pending submit on reset', async () => {
    const gate = new Deferred();
    const entered = new Deferred();
    const helpers: SchemaSubmitHelpers<Values, unknown>[] = [];

    const form = FormHarness.mount({
      initialValues: filled,
      fields: ['email', 'password'],
      onSubmit: keepHelpers(helpers, gate, entered),
    });

    const pending = form.startSubmit();

    await entered.promise;
    await form.reset();
    gate.resolve();
    expect(helpers[0]?.signal.aborted).toBe(true);
    expect((await pending).status).toBe('aborted');
    expect(form.meta.pending).toBe(false);
  });

  it('finishes as submitted when the handler resets the form to the saved values', async () => {
    const gate = new Deferred();
    const entered = new Deferred();
    const helpers: SchemaSubmitHelpers<Values, unknown>[] = [];

    const form = FormHarness.mount({
      initialValues: filled,
      fields: ['email', 'password'],
      onSubmit: resetToSaved(helpers, gate, entered),
    });

    const pending = form.startSubmit();

    await entered.promise;
    expect(form.meta.pending).toBe(true);
    expect(helpers[0]?.signal.aborted).toBe(false);

    gate.resolve();
    expect((await pending).status).toBe('submitted');
    expect(form.values).toEqual(saved);
    expect(form.meta).toMatchObject({ dirty: false, submitted: true, pending: false });
  });

  it('still aborts a submit whose handler reset the form when the form is reset from outside', async () => {
    const gate = new Deferred();
    const entered = new Deferred();
    const helpers: SchemaSubmitHelpers<Values, unknown>[] = [];

    const form = FormHarness.mount({
      initialValues: filled,
      fields: ['email', 'password'],
      onSubmit: resetToSaved(helpers, gate, entered),
    });

    const pending = form.startSubmit();

    await entered.promise;
    await form.reset({ values: filled });
    gate.resolve();
    expect(helpers[0]?.signal.aborted).toBe(true);
    expect((await pending).status).toBe('aborted');
    expect(form.values).toEqual(filled);
    expect(form.meta).toMatchObject({ submitted: false, pending: false });
  });

  it('tells before any attempt whether the form would pass, and shows no message for it', async () => {
    const form = FormHarness.mount({
      initialValues: { email: '', password: 'secret' },
      fields: [{ path: 'email', rules: [required()] }, 'password'],
    });

    expect(form.meta.valid).toBe(false);
    expect(form.error('email')).toBeUndefined();

    await form.type('email', 'ann@example.com');
    expect(form.meta.valid).toBe(true);
  });

  it('hands over the whole document of the form type next to the submitted values', async () => {
    const snapshots: Values[] = [];

    const form = FormHarness.mount<Values>({
      initialValues: filled,
      fields: ['email', 'password'],
      onSubmit: (_values, { snapshot }) => {
        snapshots.push(snapshot);
      },
    });

    await form.hide('password');
    await form.submit();
    expect(form.submissions[0]).not.toHaveProperty('password');
    expect(snapshots).toEqual([filled]);
  });

  it('moves focus to a field by its path', async () => {
    const form = FormHarness.mount({ initialValues: filled, fields: ['email', 'password'] });

    expect(form.form.focusField('password')).toBe(true);
    expect(form.focusedPath).toBe('password');
    expect(form.form[FORM_ROOT]().focusField('missing')).toBe(false);

    form.unmount();
  });
});
