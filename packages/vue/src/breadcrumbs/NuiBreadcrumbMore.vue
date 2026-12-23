<template>
  <NuiMenu :items="entry.menu" :label="label">
    <template #trigger="{ attrs }">
      <NuiButton
        v-bind="attrs"
        variant="ghost"
        tone="neutral"
        size="sm"
        class="nui-breadcrumbs__more"
        :aria-label="label"
        icon="ellipsis"
      />
    </template>
  </NuiMenu>
  <span v-for="crumb in marked" :key="crumb.key" hidden v-bind="LIST_ITEM_SCOPE">
    <NuiBreadcrumbCrumb :item="crumb.item" :current="false" :as="as" microdata />
    <meta itemprop="position" :content="String(crumb.index + 1)" />
  </span>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue';
import NuiButton from '../button/NuiButton.vue';
import NuiMenu from '../menu/NuiMenu.vue';
import NuiBreadcrumbCrumb from './NuiBreadcrumbCrumb.vue';
import type { MoreEntry } from './breadcrumbs-layout';
import { LIST_ITEM_SCOPE } from './breadcrumbs-microdata';

const {
  entry,
  label,
  as,
  microdata = false,
} = defineProps<{
  entry: MoreEntry;
  label: string;
  as?: string | Component | undefined;
  microdata?: boolean | undefined;
}>();

const marked = computed(() => (microdata ? entry.collapsed : []));
</script>
