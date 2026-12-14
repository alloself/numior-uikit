<template>
  <NuiList
    v-model="frequency"
    :items="options"
    selectable="single"
    variant="outline"
    label="Notification frequency"
    class="w-full max-w-sm"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { NuiList, type NuiOption } from '@numior/kit';

const options: NuiOption<string>[] = [
  { value: 'instant', label: 'Right away', description: 'Every event in its own email' },
  { value: 'daily', label: 'Once a day', description: 'One summary in the morning' },
  {
    value: 'weekly',
    label: 'Once a week',
    description: 'Available on a paid plan',
    disabled: true,
  },
];

const frequency = ref<string | null>('daily');
</script>
