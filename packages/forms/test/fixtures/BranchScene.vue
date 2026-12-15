<template>
  <form />
</template>

<script setup lang="ts">
import { useField, useFieldArray, useForm } from '../../src';
import type { Order } from './scenes.types';

const form = useForm<Order>({
  initialValues: {
    email: 'ann@example.com',
    billing: { city: 'Kazan' },
    note: null,
    lines: [{ sku: 'A-1' }, { sku: 'B-2' }],
  },
  onSubmit: () => undefined,
});

const email = useField('email', { form });
const billingCity = useField('city', { form: form.at('billing') });
const shippingCity = useField('city', { form: form.at('shipping', () => ({ city: '', zip: '' })) });
const noteText = useField('text', { form: form.at('note', () => ({ text: '' })) });
const lines = useFieldArray('lines', { form });

defineExpose({ form, email, billingCity, shippingCity, noteText, lines });
</script>
