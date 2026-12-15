import { describe, expect, expectTypeOf, it } from 'vite-plus/test';
import type { DeepPartial, FormAfterSlotPath, FormPath, FormPathValue, FormSlotPath } from '../src';
import {
  childPath,
  isUnder,
  joinPath,
  matchesPattern,
  normalizePath,
  patternOf,
  prefixesOf,
  segmentsOf,
} from '../src/paths/paths';

interface Team {
  name: string;
  owner: { email: string };
  members: { email: string; tags: string[] }[];
}

interface Route {
  stops: [from: string, to: { city: string }];
  seen: Set<string>;
  prices: Map<string, number>;
}

type Payment = { card: { number: string } } | { iban: string };

interface PriceList {
  prices: Record<string, number>;
}

describe('paths', () => {
  it('accepts bracket indexes from servers and keeps dots as the canonical form', () => {
    expect(normalizePath('items[0].name')).toBe('items.0.name');
    expect(normalizePath('[2].name')).toBe('2.name');
    expect(normalizePath('items.0.name')).toBe('items.0.name');
    expect(joinPath('items.0', '', 'name')).toBe('items.0.name');
  });

  it('keeps a key with a dot, a quote or digits apart from nested keys and row indexes', () => {
    expect(childPath('', 'utm.source')).toBe('["utm.source"]');
    expect(childPath('prices', '101')).toBe('prices["101"]');
    expect(childPath('lines', 2, 'say "hi"')).toBe(String.raw`lines.2["say \"hi\""]`);

    expect(segmentsOf(childPath('lines', 2, 'say "hi"'))).toEqual(['lines', 2, 'say "hi"']);
    expect(segmentsOf('prices["101"].net')).toEqual(['prices', '101', 'net']);
    expect(prefixesOf('utm["a.b"].c')).toEqual(['', 'utm', 'utm["a.b"]', 'utm["a.b"].c']);
    expect(isUnder('utm["a.b"]', 'utm')).toBe(true);
    expect(patternOf('prices["101"]')).toBe('prices["101"]');
    expect(matchesPattern('prices["101"]', 'prices.*')).toBe(true);
  });

  it('respects segment boundaries when checking a prefix', () => {
    expect(isUnder('name', 'name')).toBe(true);
    expect(isUnder('name.first', 'name')).toBe(true);
    expect(isUnder('nameSuffix', 'name')).toBe(false);
    expect(isUnder('anything', '')).toBe(true);
  });

  it('turns row indexes into stars and matches rows against them', () => {
    expect(patternOf('items.12.tags.0')).toBe('items.*.tags.*');
    expect(matchesPattern('items.3.name', 'items.*.name')).toBe(true);
    expect(matchesPattern('items.x.name', 'items.*.name')).toBe(false);
    expect(matchesPattern('items.3', 'items.*.name')).toBe(false);
  });

  it('types the paths and values of tuples, collections and unions without a shared key', () => {
    expectTypeOf<FormPath<Route>>().toEqualTypeOf<
      'stops' | 'stops.0' | 'stops.1' | 'stops.1.city' | 'seen' | 'prices'
    >();

    expectTypeOf<FormPathValue<Route, 'stops.0'>>().toEqualTypeOf<string>();
    expectTypeOf<FormPathValue<Route, 'stops.1.city'>>().toEqualTypeOf<string>();
    expectTypeOf<FormPath<Payment>>().toEqualTypeOf<'card' | 'card.number' | 'iban'>();
    expectTypeOf<FormPathValue<Payment, 'iban'>>().toEqualTypeOf<string>();
    expectTypeOf<FormPathValue<PriceList, 'prices.retail'>>().toEqualTypeOf<number>();
    expectTypeOf<DeepPartial<Route>['prices']>().toEqualTypeOf<Map<string, number> | undefined>();
  });

  it('names smart form slots by the paths of a row, without row indexes', () => {
    expectTypeOf<FormSlotPath<Team>>().toEqualTypeOf<
      'name' | 'owner' | 'owner.email' | 'members' | 'members.email' | 'members.tags'
    >();

    expectTypeOf<FormAfterSlotPath<Pick<Team, 'owner'>>>().toEqualTypeOf<
      'owner:after' | 'owner.email:after'
    >();

    expectTypeOf<'members.0.email'>().toMatchTypeOf<FormPath<Team>>();
    expectTypeOf<FormSlotPath<Record<string, unknown>>>().toEqualTypeOf<string>();
  });
});
