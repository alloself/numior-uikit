<template>
  <NuiButton variant="outline" @click="deliveryOpen = true">Доставка</NuiButton>
  <NuiDrawer v-model:open="deliveryOpen" title="Доставка" description="Куда везти заказ № 20401">
    <div class="flex flex-col items-start gap-3">
      <span class="text-sm text-muted-foreground">Адрес</span>
      <span>{{ address }}</span>
      <NuiButton size="sm" variant="outline" @click="edit">Изменить адрес</NuiButton>
    </div>
    <template #footer>
      <NuiButton @click="deliveryOpen = false">Готово</NuiButton>
    </template>
  </NuiDrawer>
  <NuiDrawer
    v-model:open="addressOpen"
    title="Адрес доставки"
    description="Курьер приедет по этому адресу"
  >
    <form :id="formId" class="flex flex-col gap-3" @submit.prevent="save">
      <NuiInput v-model="draft.city" label="Город" />
      <NuiInput v-model="draft.street" label="Улица и дом" />
      <NuiInput v-model="draft.flat" label="Квартира" />
    </form>
    <template #footer>
      <NuiButton variant="ghost" tone="neutral" icon="arrow-left" @click="addressOpen = false">
        Назад
      </NuiButton>
      <NuiButton type="submit" :form="formId">Сохранить</NuiButton>
    </template>
  </NuiDrawer>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useId } from 'vue';
import { NuiButton, NuiDrawer, NuiInput } from '@numior/kit';

const formId = useId();
const deliveryOpen = ref(false);
const addressOpen = ref(false);
const saved = reactive({ city: 'Москва', street: 'Тверская, 12', flat: '45' });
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
