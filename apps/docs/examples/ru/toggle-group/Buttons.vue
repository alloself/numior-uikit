<template>
  <NuiToggleGroup v-model="delivery" required label="Способ доставки">
    <NuiButton value="courier">Курьер</NuiButton>
    <NuiButton value="pickup">Самовывоз</NuiButton>
    <NuiButton value="post" disabled>Почта</NuiButton>
  </NuiToggleGroup>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { NuiButton, NuiToggleGroup } from '@numior/kit';

const delivery = ref<string | null>('courier');
</script>
