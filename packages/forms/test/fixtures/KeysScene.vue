<template>
  <form />
</template>

<script setup lang="ts">
import { customAsync, useField, useFieldArray, useForm } from '../../src';
import type { Campaign } from './scenes.types';

const form = useForm<Campaign>({
  initialValues: {
    'utm.source': 'ads',
    tags: ['new', 'sale'],
    contacts: [],
    payment: { kind: 'card', number: '4242' },
  },
});

const source = useField('utm.source', {
  form,
  rules: [customAsync(async (value) => (value.trim() === '' ? 'Name the source' : undefined))],
});

const price = useField('101', { form: form.at('prices', () => ({})) });
const tags = useFieldArray('tags', { form });
const secondTag = useField(1, { form: form.at('tags') });

const card = form.at('payment').narrow(
  (payment) => payment.kind === 'card',
  () => ({ kind: 'card', number: '' }),
);

const cardNumber = useField('number', { form: card });

defineExpose({ form, source, price, tags, secondTag, cardNumber });
</script>
