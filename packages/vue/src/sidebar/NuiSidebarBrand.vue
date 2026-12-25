<template>
  <component
    :is="tag"
    class="nui-sidebar-brand"
    :class="{ 'nui-sidebar-brand--link': isLink }"
    v-bind="linkAttrs"
    @click="onClick"
  >
    <span class="nui-sidebar-brand__mark" aria-hidden="true"><slot name="mark" /></span>
    <span class="nui-sidebar-brand__label"
      ><slot>{{ label }}</slot></span
    >
  </component>
</template>

<script setup lang="ts">
import { computed, useSlots } from 'vue';
import { destinationAttrs, useLinkTag } from '../shared/destination';
import { useSidebar } from './sidebar-context';
import type { NuiSidebarBrandProps } from './sidebar.types';

const { label, href, to, as } = defineProps<NuiSidebarBrandProps>();

defineSlots<{ default(): unknown; mark(): unknown }>();

const slots = useSlots();
const sidebar = useSidebar();
const linkTag = useLinkTag(() => ({ as, to }));

const isLink = computed(() => href !== undefined || to !== undefined);
const tag = computed(() => (isLink.value ? linkTag.value : 'div'));

const linkAttrs = computed(() =>
  isLink.value
    ? {
        ...destinationAttrs(href, to, linkTag.value),
        'aria-label': slots.default === undefined ? undefined : label,
      }
    : {},
);

const onClick = (): void => {
  if (!isLink.value || !sidebar.mobile.value) {
    return;
  }

  sidebar.closeMobile();
};
</script>
