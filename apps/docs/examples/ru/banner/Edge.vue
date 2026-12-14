<template>
  <div class="w-full overflow-hidden rounded-lg border border-border">
    <NuiBanner
      placement="edge"
      tone="warning"
      title="Тариф «Магазин» заканчивается через 3 дня"
      description="Продлите его до 17 декабря, чтобы витрина продолжала принимать заказы."
    />
    <div class="flex flex-col gap-1 p-4">
      <span class="font-medium">Заказы</span>
      <span class="text-sm text-muted-foreground">За неделю пришло 48 заказов на 412 300 ₽.</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { NuiBanner } from '@numior/kit';
</script>
