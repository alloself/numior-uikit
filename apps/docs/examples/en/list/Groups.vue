<template>
  <NuiList
    v-model="section"
    :items="groups"
    selectable="single"
    variant="outline"
    label="Settings section"
    class="w-full max-w-sm"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { NuiList, type NuiOptionSource } from '@numior/kit';

const groups: NuiOptionSource = [
  {
    label: 'Account',
    items: [
      { value: 'profile', label: 'Profile' },
      { value: 'security', label: 'Security' },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { value: 'members', label: 'Members' },
      { value: 'billing', label: 'Billing' },
    ],
  },
  {
    label: 'Notifications',
    items: [
      { value: 'email', label: 'Email' },
      { value: 'push', label: 'Push' },
    ],
  },
];

const section = ref<string | null>('security');
</script>
