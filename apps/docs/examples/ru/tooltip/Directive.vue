<template>
  <div class="flex gap-1">
    <NuiButton
      v-nui-tooltip="'Создаст черновик с тем же составом'"
      variant="ghost"
      tone="neutral"
      icon="copy"
      aria-label="Копировать заказ"
    />
    <NuiButton
      v-nui-tooltip="'Скопирует ссылку для клиента'"
      variant="ghost"
      tone="neutral"
      icon="link"
      aria-label="Ссылка на заказ"
    />
    <NuiButton
      v-nui-tooltip:bottom="'Заказ пролежит в корзине 30 дней'"
      variant="ghost"
      tone="error"
      icon="trash"
      aria-label="Удалить заказ"
    />
  </div>
</template>

<script setup lang="ts">
import { NuiButton, vNuiTooltip } from '@numior/kit';
</script>
