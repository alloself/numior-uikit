<template>
  <NuiButton variant="outline" @click="deliveryOpen = true">Delivery</NuiButton>
  <NuiDrawer v-model:open="deliveryOpen" title="Delivery" description="Where order #20401 goes">
    <div class="flex flex-col items-start gap-3">
      <span class="text-sm text-muted-foreground">Address</span>
      <span>{{ address }}</span>
      <NuiButton size="sm" variant="outline" @click="edit">Change address</NuiButton>
    </div>
    <template #footer>
      <NuiButton @click="deliveryOpen = false">Done</NuiButton>
    </template>
  </NuiDrawer>
  <NuiDrawer
    v-model:open="addressOpen"
    title="Delivery address"
    description="The courier comes to this address"
  >
    <form :id="formId" class="flex flex-col gap-3" @submit.prevent="save">
      <NuiInput v-model="draft.city" label="City" />
      <NuiInput v-model="draft.street" label="Street and number" />
      <NuiInput v-model="draft.flat" label="Apartment" />
    </form>
    <template #footer>
      <NuiButton variant="ghost" tone="neutral" icon="arrow-left" @click="addressOpen = false">
        Back
      </NuiButton>
      <NuiButton type="submit" :form="formId">Save</NuiButton>
    </template>
  </NuiDrawer>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useId } from 'vue';
import { NuiButton, NuiDrawer, NuiInput } from '@numior/kit';

const formId = useId();
const deliveryOpen = ref(false);
const addressOpen = ref(false);
const saved = reactive({ city: 'Boston', street: '12 Beacon Street', flat: '45' });
const draft = reactive({ ...saved });
const address = computed(() => [saved.city, saved.street, saved.flat].join(', '));

const edit = (): void => {
  Object.assign(draft, saved);
  addressOpen.value = true;
};

const save = (): void => {
  Object.assign(saved, draft);
  addressOpen.value = false;
};
</script>
