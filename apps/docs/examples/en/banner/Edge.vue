<template>
  <div class="w-full overflow-hidden rounded-lg border border-border">
    <NuiBanner
      placement="edge"
      tone="warning"
      title="Your plan ends in 3 days"
      description="Renew it by December 17 to keep the storefront taking orders."
    />
    <div class="flex flex-col gap-1 p-4">
      <span class="font-medium">Orders</span>
      <span class="text-sm text-muted-foreground">48 orders came in this week, worth $5,140.</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { NuiBanner } from '@numior/kit';
</script>
