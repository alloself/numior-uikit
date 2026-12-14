<template>
  <NuiToggleGroup v-model="delivery" required label="Delivery method">
    <NuiButton value="courier">Courier</NuiButton>
    <NuiButton value="pickup">Pickup</NuiButton>
    <NuiButton value="post" disabled>Post</NuiButton>
  </NuiToggleGroup>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { NuiButton, NuiToggleGroup } from '@numior/kit';

const delivery = ref<string | null>('courier');
</script>
