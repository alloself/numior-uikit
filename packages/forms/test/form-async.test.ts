import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { customAsync, required } from '../src';
import { CodeCheck } from './harness/code-check';
import { DocumentCheck } from './harness/document';
import { FormHarness, type FieldSpec } from './harness/form';
import { LoginCheck } from './harness/login';

const mountLogin = (
  check: LoginCheck,
  field: Partial<FieldSpec> = {},
): FormHarness<{ login: string }> =>
  FormHarness.mount({
    initialValues: { login: '' },
    fields: [{ path: 'login', rules: [required(), check.rule], ...field }],
  });

const PASSPORTS: ReadonlyMap<string, readonly string[]> = new Map([
  ['fr', ['A123']],
  ['de', ['B456']],
]);

const mountDocument = (
  check: DocumentCheck,
  document: Partial<FieldSpec> = {},
): FormHarness<{ country: string; document: string }> =>
  FormHarness.mount({
    initialValues: { country: 'fr', document: '' },
    fields: ['country', { path: 'document', rules: [check.rule], ...document }],
  });

describe('asynchronous checks', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('leaves the network alone while the form is quiet', async () => {
    const check = new LoginCheck(['ann']);
    const form = mountLogin(check);

    await form.type('login', 'ann');
    await form.wait(1000);
    expect(check.calls).toEqual([]);
  });

  it('waits for the check at submit without debouncing and blocks on its message', async () => {
    const check = new LoginCheck(['ann']);
    const form = mountLogin(check);

    await form.type('login', 'ann');

    const submitting = form.startSubmit();

    await form.wait(100);
    expect((await submitting).status).toBe('invalid');
    expect(form.error('login')).toBe('This login is taken');
    expect(check.calls).toEqual(['ann']);
  });

  it('blocks the submission with a message when a check cannot answer and asks again at the next one', async () => {
    const check = new LoginCheck(['ann']);
    const failures: unknown[] = [];

    const form = FormHarness.mount({
      initialValues: { login: '' },
      fields: [{ path: 'login', rules: [required(), check.rule] }],
      onCheckError: (error, path) => failures.push([path, String(error)]),
    });

    check.down = true;
    await form.type('login', 'bob');

    const submitting = form.startSubmit();

    await form.wait(100);

    expect((await submitting).status).toBe('invalid');
    expect(form.error('login')).toBe('Could not check this value. Try again.');
    expect(failures).toEqual([['login', 'Error: network down']]);
    expect(form.submissions).toEqual([]);

    check.down = false;

    const again = form.startSubmit();

    await form.wait(100);

    expect((await again).status).toBe('submitted');
    expect(form.error('login')).toBeUndefined();
    expect(check.calls).toEqual(['bob', 'bob']);
  });

  it('holds a field invalid while its background check cannot answer and asks again when the field is left', async () => {
    const check = new LoginCheck(['ann']);
    const form = mountLogin(check, { validateOn: 'change', debounce: 0 });

    check.down = true;
    await form.type('login', 'bob');
    await form.wait(100);

    expect(form.error('login')).toBe('Could not check this value. Try again.');
    expect(form.pending('login')).toBe(false);
    expect(form.meta.valid).toBe(false);

    check.down = false;
    await form.blur('login');
    await form.wait(100);

    expect(form.error('login')).toBeUndefined();
    expect(form.meta.valid).toBe(true);
    expect(check.calls).toEqual(['bob', 'bob']);
  });

  it('debounces checks after an attempt and aborts a check that lost the race', async () => {
    const check = new LoginCheck(['ann']);
    const form = mountLogin(check);

    await form.type('login', 'bob');

    const submitting = form.startSubmit();

    await form.wait(100);
    await submitting;
    await form.type('login', 'bo');
    await form.wait(299);
    await form.type('login', 'ann');
    await form.wait(299);
    expect(check.calls).toEqual(['bob']);

    await form.wait(1);
    expect(check.calls).toEqual(['bob', 'ann']);

    await form.type('login', 'bob');
    await form.wait(300);
    expect(check.signals[1]?.aborted).toBe(true);

    await form.wait(100);
    await form.settle();
    expect(form.error('login')).toBeUndefined();
  });

  it('marks the field pending until the check answers', async () => {
    const check = new LoginCheck(['ann']);
    const form = mountLogin(check, { validateOn: 'change' });

    await form.type('login', 'ann');
    expect(form.pending('login')).toBe(true);

    await form.wait(400);
    await form.settle();
    expect(form.pending('login')).toBe(false);
    expect(form.error('login')).toBe('This login is taken');
  });

  it('throws away a check that answers after a reset', async () => {
    const check = new LoginCheck(['ann']);
    const form = mountLogin(check, { validateOn: 'change' });

    await form.type('login', 'ann');
    await form.wait(300);
    await form.reset();
    await form.wait(100);
    await form.settle();
    expect(form.error('login')).toBeUndefined();
    expect(form.pending('login')).toBe(false);
  });

  it('skips the network while the field fails its own rules', async () => {
    const check = new LoginCheck(['ann']);
    const form = mountLogin(check);

    expect((await form.submit()).status).toBe('invalid');
    expect(form.error('login')).toBe('Fill in this field');
    expect(check.calls).toEqual([]);
  });

  it('reuses the answer for a value it has already checked', async () => {
    const check = new LoginCheck(['ann']);
    const form = mountLogin(check);

    await form.type('login', 'ann');

    const first = form.startSubmit();

    await form.wait(100);
    await first;
    expect((await form.submit()).status).toBe('invalid');
    expect(check.calls).toEqual(['ann']);
  });

  it('asks again at submit when a value the check read has changed since its answer', async () => {
    const check = new DocumentCheck(PASSPORTS);
    const form = mountDocument(check, { validateOn: 'blur' });

    await form.type('document', 'A123');
    await form.blur('document');
    await form.wait(100);
    await form.settle();
    expect(form.error('document')).toBeUndefined();

    await form.type('country', 'de');

    const submitting = form.startSubmit();

    await form.wait(100);
    expect((await submitting).status).toBe('invalid');
    expect(form.error('document')).toBe('Unknown document for this country');
    expect(check.calls).toEqual(['fr:A123', 'de:A123']);
  });

  it('rechecks an attempted field when a value its check read changes, and reuses that answer', async () => {
    const check = new DocumentCheck(PASSPORTS);
    const form = mountDocument(check);

    await form.type('document', 'A123');

    const first = form.startSubmit();

    await form.wait(100);
    expect((await first).status).toBe('submitted');

    await form.type('country', 'de');
    await form.wait(300);
    expect(check.calls).toEqual(['fr:A123', 'de:A123']);

    await form.wait(100);
    await form.settle();
    expect(form.error('document')).toBe('Unknown document for this country');
    expect((await form.submit()).status).toBe('invalid');
    expect(check.calls).toEqual(['fr:A123', 'de:A123']);
  });

  it('asks again when a value its running check read has changed before the answer', async () => {
    const check = new DocumentCheck(PASSPORTS);
    const form = mountDocument(check, { validateOn: 'change' });

    await form.type('document', 'A123');
    await form.wait(350);
    expect(check.calls).toEqual(['fr:A123']);

    await form.type('country', 'de');
    await form.wait(600);
    await form.settle();
    expect(check.calls).toEqual(['fr:A123', 'de:A123']);
    expect(form.error('document')).toBe('Unknown document for this country');
  });

  it('answers a silent validation after the checks it needs and shows nothing', async () => {
    const check = new LoginCheck(['ann']);
    const form = mountLogin(check);

    await form.type('login', 'ann');

    const validating = form.startValidate({ silent: true });

    await form.wait(100);
    expect((await validating).valid).toBe(false);
    expect(form.error('login')).toBeUndefined();
    expect(check.calls).toEqual(['ann']);
  });

  it('tells that checks are running until the last answer arrives', async () => {
    const check = new LoginCheck(['ann']);
    const form = mountLogin(check);

    await form.type('login', 'bob');
    expect(form.meta.validating).toBe(false);

    const validation = form.startValidate({ silent: true });

    await form.wait(50);
    expect(form.meta).toMatchObject({ validating: true, pending: false });

    await form.wait(100);
    await validation;
    expect(form.meta).toMatchObject({ validating: false, valid: true });
  });

  it('checks a value that changed while its submit check ran before delivering it', async () => {
    const check = new CodeCheck();

    const form = FormHarness.mount({
      initialValues: { code: 'good' },
      fields: [{ path: 'code', rules: [check.rule] }],
    });

    const submitting = form.startSubmit();

    await check.entered();
    await form.change('code', 'bad');
    check.open();
    expect((await submitting).status).toBe('invalid');
    expect(form.submissions).toEqual([]);
    expect(form.error('code')).toBe('Unknown code');
    expect(check.calls).toEqual(['good', 'bad']);
  });

  it('runs an asynchronous rule on a list-valued field', async () => {
    const seen: unknown[] = [];

    const form = FormHarness.mount({
      initialValues: { tags: ['a'] },
      fields: [
        {
          path: 'tags',
          rules: [
            customAsync(async (value) => {
              seen.push(value);
              return undefined;
            }),
          ],
        },
      ],
    });

    expect((await form.validate()).valid).toBe(true);
    expect((await form.submit()).status).toBe('submitted');
    expect(form.submissions).toEqual([{ tags: ['a'] }]);
    expect(seen).toEqual([['a']]);
  });

  it('checks right away when a blur field is left', async () => {
    const check = new LoginCheck(['ann']);
    const form = mountLogin(check, { validateOn: 'blur' });

    await form.type('login', 'ann');
    expect(check.calls).toEqual([]);

    await form.blur('login');
    await form.wait(100);
    await form.settle();
    expect(form.error('login')).toBe('This login is taken');
  });
});
