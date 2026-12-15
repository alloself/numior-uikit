<template>
  <div class="flex w-full max-w-sm flex-col gap-3">
    <NuiForm :form="form" submit-label="Save the address">
      <NuiFormField
        v-slot="{ field }"
        :form="form"
        name="recipient"
        :rules="filled"
        label="Recipient"
        required
      >
        <NuiInput v-bind="field" autocomplete="name" />
      </NuiFormField>
      <NuiFormField
        v-slot="{ field }"
        :form="address"
        name="city"
        :rules="filled"
        label="City"
        required
      >
        <NuiInput v-bind="field" autocomplete="address-level2" />
      </NuiFormField>
      <NuiFormField
        v-slot="{ field }"
        :form="address"
        name="street"
        :rules="filled"
        label="Street and house"
        required
      >
        <NuiInput v-bind="field" autocomplete="street-address" />
      </NuiFormField>
    </NuiForm>
    <p v-if="saved" class="m-0 text-sm text-muted-foreground">{{ saved }}</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { promiseTimeout } from '@vueuse/core';
import { NuiInput } from '@numior/kit';
import { NuiForm, NuiFormField, required, useForm } from '@numior/kit/forms';
import { customers } from '#demo/customers';

interface Delivery {
  recipient: string;
  address: { city: string; street: string };
}

const filled = [required()];

const [customer] = customers;

const saved = ref('');

const form = useForm<Delivery>({
  initialValues: {
    recipient: customer?.name ?? '',
    address: { city: customer?.city ?? '', street: '' },
  },
  onSubmit: async () => {
    await promiseTimeout(600);
    saved.value = 'The delivery address is saved';
  },
});

const address = form.at('address');
</script>
