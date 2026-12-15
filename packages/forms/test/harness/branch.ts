import { mount } from '@vue/test-utils';
import type { FieldArray, FormContext, FormField } from '../../src';
import BranchScene from '../fixtures/BranchScene.vue';
import type { Order, OrderLine } from '../fixtures/scenes.types';

export interface Branches {
  readonly form: FormContext<Order>;
  readonly email: FormField<string>;
  readonly billingCity: FormField<string>;
  readonly shippingCity: FormField<string | undefined>;
  readonly noteText: FormField<string | null>;
  readonly lines: FieldArray<Order, OrderLine>;
}

export const mountBranches = (): Branches => mount(BranchScene).vm;
