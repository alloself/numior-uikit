import { mount } from '@vue/test-utils';
import type { FieldArray, FormContext, FormField } from '../../src';
import BranchScene from '../fixtures/BranchScene.vue';
import KeysScene from '../fixtures/KeysScene.vue';
import type { Campaign, Order, OrderLine } from '../fixtures/scenes.types';

export interface Branches {
  readonly form: FormContext<Order>;
  readonly email: FormField<string>;
  readonly billingCity: FormField<string>;
  readonly shippingCity: FormField<string>;
  readonly noteText: FormField<string>;
  readonly lines: FieldArray<Order, OrderLine>;
}

export interface Keys {
  readonly form: FormContext<Campaign>;
  readonly source: FormField<string>;
  readonly price: FormField<number | undefined, number>;
  readonly tags: FieldArray<Campaign, string>;
  readonly secondTag: FormField<string | undefined, string>;
  readonly cardNumber: FormField<string>;
}

export const mountKeys = (): Keys => mount(KeysScene).vm;

export const mountBranches = (): Branches => mount(BranchScene).vm;
