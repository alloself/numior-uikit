import { describe, expect, expectTypeOf, it } from 'vite-plus/test';
import type { BranchKey, BranchValue, ListRow } from '../src';
import type { Order, OrderLine } from './fixtures/scenes.types';
import { FORM_LENS } from '../src/form/form-context';
import { mountBranches, mountKeys } from './harness/branch';

describe('form branches', () => {
  it('binds a field by the key of its level and builds the path from the keys', () => {
    const scene = mountBranches();

    expect(
      [scene.email, scene.billingCity, scene.shippingCity, scene.noteText].map(
        (field) => field.path.value,
      ),
    ).toEqual(['email', 'billing.city', 'shipping.city', 'note.text']);

    expect(scene.lines.fields.value.map((row) => row.path)).toEqual(['lines.0', 'lines.1']);
  });

  it('reads a missing object through its empty value and creates it whole on the first write', async () => {
    const scene = mountBranches();

    expect([scene.shippingCity.value.value, scene.noteText.value.value]).toEqual(['', '']);
    expect(scene.form.values).toMatchObject({ billing: { city: 'Kazan' }, note: null });
    expect(scene.form.values).not.toHaveProperty('shipping');

    await scene.shippingCity.setValue('Ufa');
    await scene.noteText.setValue('Call first');

    expect(scene.form.values).toMatchObject({
      shipping: { city: 'Ufa', zip: '' },
      note: { text: 'Call first' },
    });
  });

  it('keeps the last value of a removed row for the field that is still on the screen', async () => {
    const scene = mountBranches();
    const last = scene.lines.fields.value.at(-1);

    await scene.lines.remove(1);

    expect(last?.form[FORM_LENS].read({ ...scene.form.values, lines: [] })).toEqual({ sku: 'B-2' });
  });

  it('gives every row a branch whose path follows the row when rows move', async () => {
    const scene = mountBranches();
    const [first] = scene.lines.fields.value;

    expect(first?.form).toBeDefined();

    await scene.lines.move(0, 1);

    const moved = scene.lines.fields.value.find((row) => row.key === first?.key);

    expect(moved?.path).toBe('lines.1');
    expect(moved?.value).toEqual({ sku: 'A-1' });
  });

  it('writes a key with a dot and a key of digits to the place it reads them from', async () => {
    const scene = mountKeys();

    await scene.source.setValue('mail');
    await scene.price.setValue(5);

    expect(scene.source.value.value).toBe('mail');
    expect(scene.price.value.value).toBe(5);
    expect(scene.form.values).toMatchObject({ 'utm.source': 'mail', prices: { 101: 5 } });
    expect(scene.form.values).not.toHaveProperty('utm');
  });

  it('binds an item of a list of plain values by its index', async () => {
    const scene = mountKeys();

    expect(scene.secondTag.path.value).toBe('tags.1');

    await scene.secondTag.setValue('hit');
    expect(scene.form.values.tags).toEqual(['new', 'hit']);

    await scene.tags.remove(1);
    await scene.secondTag.setValue('late');
    expect(scene.form.values.tags).toEqual(['new']);
  });

  it('reaches the keys of one variant of a union through a narrowed branch', async () => {
    const scene = mountKeys();

    await scene.cardNumber.setValue('5555');
    expect(scene.form.values.payment).toEqual({ kind: 'card', number: '5555' });

    await scene.form.setFieldValue('payment', { kind: 'cash', amount: 100 });
    expect(scene.cardNumber.value.value).toBe('');
    expect(scene.form.values.payment).toEqual({ kind: 'cash', amount: 100 });
  });

  it('replaces another variant as a whole, so a write never mixes two variants', async () => {
    const scene = mountKeys();

    await scene.form.setFieldValue('payment', { kind: 'cash', amount: 100 });
    await scene.cardNumber.setValue('5555');

    expect(scene.form.values.payment).toEqual({ kind: 'card', number: '5555' });
  });

  it('leaves a list without holes when a value is set in a row it does not have', async () => {
    const scene = mountKeys();

    await scene.form.setFieldValue('contacts.2.name', 'Ann');

    expect(scene.form.values.contacts).toEqual([]);
  });

  it('types a value by its key and leaves out the keys of other levels and of lists', () => {
    expectTypeOf<ListRow<Order, 'lines'>>().toEqualTypeOf<OrderLine>();
    expectTypeOf<BranchValue<Order['shipping'], 'city'>>().toEqualTypeOf<string | undefined>();

    expectTypeOf<BranchKey<Order>>().toEqualTypeOf<
      'email' | 'billing' | 'shipping' | 'note' | 'lines'
    >();

    expectTypeOf<'emial'>().not.toMatchTypeOf<BranchKey<Order>>();
    expectTypeOf<'city'>().not.toMatchTypeOf<BranchKey<Order>>();
    expectTypeOf<BranchKey<Order['lines']>>().toEqualTypeOf<number>();
    expectTypeOf<BranchKey<string>>().toEqualTypeOf<never>();
    expectTypeOf<BranchKey<Date>>().toEqualTypeOf<never>();
    expectTypeOf<BranchValue<Record<string, number>, 'a'>>().toEqualTypeOf<number | undefined>();
  });
});
