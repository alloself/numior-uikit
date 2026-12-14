<template>
  <NuiButton variant="outline" icon="clock" @click="listOpen = true">Последние заказы</NuiButton>
  <NuiDrawer
    v-model:open="listOpen"
    title="Последние заказы"
    description="Откройте заказ, чтобы увидеть состав"
    size="lg"
  >
    <ul class="m-0 flex list-none flex-col gap-2 p-0">
      <li v-for="order in recent" :key="order.id" class="flex items-center justify-between gap-3">
        <span>Заказ № {{ order.id }} · {{ money.format(order.total) }}</span>
        <NuiButton size="sm" variant="ghost" tone="neutral" @click="show(order)">Открыть</NuiButton>
      </li>
    </ul>
  </NuiDrawer>
  <NuiDrawer
    v-model:open="orderOpen"
    :title="picked ? `Заказ № ${picked.id}` : ''"
    :description="picked ? `Статус: ${ORDER_STATUSES[picked.status]}` : ''"
  >
    <ul v-if="picked" class="m-0 flex list-none flex-col gap-2 p-0">
      <li v-for="line in picked.lines" :key="line.sku" class="flex justify-between gap-3">
        <span>{{ line.name }} × {{ line.quantity }}</span>
        <span>{{ money.format(line.price * line.quantity) }}</span>
      </li>
      <li class="flex justify-between gap-3 font-medium">
        <span>Итого</span>
        <span>{{ money.format(picked.total) }}</span>
      </li>
    </ul>
    <template #footer>
      <NuiButton variant="ghost" tone="neutral" @click="orderOpen = false">Закрыть</NuiButton>
    </template>
  </NuiDrawer>
</template>

<script setup lang="ts">
import { ref, shallowRef } from 'vue';
import { NuiButton, NuiDrawer } from '@numior/kit';
import { ORDER_STATUSES, orders, type Order } from '#demo/orders';

const listOpen = ref(false);
const orderOpen = ref(false);
const picked = shallowRef<Order>();
const recent = orders.slice(0, 4);

const money = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 0,
});

const show = (order: Order): void => {
  picked.value = order;
  orderOpen.value = true;
};
</script>
