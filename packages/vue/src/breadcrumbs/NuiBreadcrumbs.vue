<template>
  <nav class="nui-breadcrumbs" :aria-label="labelText">
    <ol class="nui-breadcrumbs__list" v-bind="listScope">
      <li
        v-for="(entry, position) in entries"
        :key="entry.key"
        class="nui-breadcrumbs__item"
        v-bind="itemScope(entry)"
      >
        <NuiBreadcrumbMore
          v-if="entry.kind === BreadcrumbEntryKind.More"
          :entry="entry"
          :label="moreText"
          :as="as"
          :microdata="marked"
        />
        <template v-else>
          <slot name="item" :item="entry.item" :index="entry.index" :current="entry.current">
            <NuiBreadcrumbCrumb
              :item="entry.item"
              :current="entry.current"
              :as="as"
              :microdata="marked"
            />
          </slot>
          <meta v-if="marked" itemprop="position" :content="String(entry.index + 1)" />
        </template>
        <NuiIcon
          v-if="position < entries.length - 1"
          :icon="separator"
          class="nui-breadcrumbs__separator"
        />
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useMessages, useMicrodata } from '@numior/primitives';
import NuiIcon from '../icon/NuiIcon.vue';
import NuiBreadcrumbCrumb from './NuiBreadcrumbCrumb.vue';
import NuiBreadcrumbMore from './NuiBreadcrumbMore.vue';
import { layoutBreadcrumbs, type BreadcrumbEntry } from './breadcrumbs-layout';
import { BREADCRUMB_LIST_SCOPE, LIST_ITEM_SCOPE } from './breadcrumbs-microdata';
import { breadcrumbsMessages } from './breadcrumbs.messages';
import {
  BreadcrumbEntryKind,
  type NuiBreadcrumbsItemSlot,
  type NuiBreadcrumbsProps,
} from './breadcrumbs.types';

const {
  items,
  maxItems,
  separator = 'chevron-right',
  label,
  moreLabel,
  as,
  microdata = undefined,
} = defineProps<NuiBreadcrumbsProps>();

defineSlots<{ item(props: NuiBreadcrumbsItemSlot): unknown }>();

const messages = useMessages(breadcrumbsMessages);
const marked = useMicrodata(() => microdata);

const labelText = computed(() => label ?? messages.value.label);
const moreText = computed(() => moreLabel ?? messages.value.more);
const entries = computed(() => layoutBreadcrumbs(items, maxItems, as));
const listScope = computed(() => (marked.value ? BREADCRUMB_LIST_SCOPE : {}));

const itemScope = (entry: BreadcrumbEntry) =>
  marked.value && entry.kind === BreadcrumbEntryKind.Item ? LIST_ITEM_SCOPE : {};
</script>
