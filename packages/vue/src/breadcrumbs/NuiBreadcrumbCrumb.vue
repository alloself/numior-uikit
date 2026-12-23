<template>
  <span v-if="current" class="nui-breadcrumbs__current" aria-current="page">
    <NuiIcon v-if="item.icon" :icon="item.icon" class="nui-breadcrumbs__icon" />
    <span :itemprop="nameProp">{{ item.label }}</span>
  </span>
  <NuiLink
    v-else
    :as="as"
    :href="item.href"
    :to="item.to"
    tone="neutral"
    underline="hover"
    class="nui-breadcrumbs__link"
    :itemprop="linkProp"
  >
    <NuiIcon v-if="item.icon" :icon="item.icon" class="nui-breadcrumbs__icon" />
    <span :itemprop="nameProp">{{ item.label }}</span>
  </NuiLink>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue';
import NuiIcon from '../icon/NuiIcon.vue';
import NuiLink from '../link/NuiLink.vue';
import { hasDestination } from './breadcrumbs-microdata';
import type { NuiBreadcrumbItem } from './breadcrumbs.types';

const {
  item,
  current,
  as,
  microdata = false,
} = defineProps<{
  item: NuiBreadcrumbItem;
  current: boolean;
  as?: string | Component | undefined;
  microdata?: boolean | undefined;
}>();

const nameProp = computed(() => (microdata ? 'name' : undefined));
const linkProp = computed(() => (microdata && hasDestination(item) ? 'item' : undefined));
</script>
