<template>
  <NuiList
    v-model="section"
    :items="groups"
    selectable="single"
    variant="outline"
    label="Раздел настроек"
    class="w-full max-w-sm"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { NuiList, type NuiOptionSource } from '@numior/kit';

const groups: NuiOptionSource = [
  {
    label: 'Аккаунт',
    items: [
      { value: 'profile', label: 'Профиль' },
      { value: 'security', label: 'Безопасность' },
    ],
  },
  {
    label: 'Рабочее пространство',
    items: [
      { value: 'members', label: 'Участники' },
      { value: 'billing', label: 'Оплата' },
    ],
  },
  {
    label: 'Уведомления',
    items: [
      { value: 'email', label: 'Почта' },
      { value: 'push', label: 'На телефоне' },
    ],
  },
];

const section = ref<string | null>('security');
</script>
