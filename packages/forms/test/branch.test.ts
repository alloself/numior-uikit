import { describe, expect, expectTypeOf, it } from 'vite-plus/test';
import type { BranchKey, BranchValue, ListRow } from '../src';
import type { Order, OrderLine } from './fixtures/scenes.types';
import { mountBranches } from './harness/branch';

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

  it('reads a missing object as a missing value and creates it on the first write', async () => {
    const scene = mountBranches();

    expect(scene.shippingCity.value.value).toBeUndefined();

    await scene.shippingCity.setValue('Ufa');

    expect(scene.form.values.shipping).toEqual({ city: 'Ufa' });
    expect(scene.shippingCity.value.value).toBe('Ufa');
  });

  it('keeps the null of a nullable object as the value of its fields', () => {
    const scene = mountBranches();

    expect(scene.noteText.value.value).toBeNull();
    expect(scene.billingCity.value.value).toBe('Kazan');
  });

  it('gives every row a branch whose path follows the row when rows move', async () => {
    const scene = mountBranches();
    const [first] = scene.lines.fields.value;

    expect(first?.form.at('sku')).toBeDefined();

    await scene.lines.move(0, 1);

    const moved = scene.lines.fields.value.find((row) => row.key === first?.key);

    expect(moved?.path).toBe('lines.1');
    expect(moved?.value).toEqual({ sku: 'A-1' });
  });

  it('types a value by its key and leaves out the keys of other levels and of lists', () => {
    expectTypeOf<ListRow<Order, 'lines'>>().toEqualTypeOf<OrderLine>();
    expectTypeOf<BranchValue<Order['shipping'], 'city'>>().toEqualTypeOf<string | undefined>();

    expectTypeOf<BranchKey<Order>>().toEqualTypeOf<
      'email' | 'billing' | 'shipping' | 'note' | 'lines'
    >();

    expectTypeOf<'emial'>().not.toMatchTypeOf<BranchKey<Order>>();
    expectTypeOf<'city'>().not.toMatchTypeOf<BranchKey<Order>>();
    expectTypeOf<BranchKey<Order['lines']>>().toEqualTypeOf<never>();
  });
});
