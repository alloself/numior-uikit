<template>
  <li>
    <input :id="`row-${row.key}`" :value="text(value)" @input="onInput" @blur="onBlur" />
    <span v-if="errorMessage !== undefined" :id="`row-${row.key}-error`">{{ errorMessage }}</span>
  </li>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue';
import { useField, type AnyFieldRule, type FieldArrayRow, type FormBranch } from '../../src';
import type { Contact, RowProbes, Team } from './scenes.types';

const {
  row,
  rules = [],
  keepValue = undefined,
  probes,
} = defineProps<{
  row: FieldArrayRow<Team, Contact>;
  rules?: readonly AnyFieldRule<string | undefined, Team>[] | undefined;
  keepValue?: boolean | undefined;
  probes: RowProbes;
}>();

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

const branch = computed((): FormBranch<Team, Partial<Contact>> => row.form);

const field = useField('name', { form: branch, rules, keepValue: () => keepValue });

const { value, errorMessage } = field;
const { key } = row;

probes.rows.set(key, field);
onBeforeUnmount(() => probes.rows.delete(key));

const onInput = (event: Event): void => {
  if (!(event.target instanceof HTMLInputElement)) {
    return;
  }

  probes.work.set(key, field.setValue(event.target.value));
};

const onBlur = (): void => {
  probes.work.set(key, field.handleBlur());
};
</script>
