<template>
  <NuiLayout id="shell" content-as="div">
    <template #sidebar>
      <NuiSidebar label="Sections">
        <NuiSidebarContent>
          <NuiSidebarGroup label="Links" :items="LINKS" />
        </NuiSidebarContent>
      </NuiSidebar>
    </template>
    <NuiList :items="LINKS" />
    <NuiTree :items="NODES" label="Files" />
    <NuiStepper model-value="pay" :steps="STEPS" />
    <NuiTabs model-value="#docs" :links="TABS" label="Sections" />
    <NuiAvatarGroup :items="PEOPLE" label="Team" />
    <NuiRadioGroup model-value="card" name="pay" label="Payment" :options="PAYMENTS" />
    <NuiCheckboxGroup :values="['mail']" name="channels" label="Channels" :options="CHANNELS" />
    <NuiCard itemscope itemtype="https://schema.org/Product">
      <NuiCardHeader>
        <NuiCardTitle itemprop="name">Orion chair</NuiCardTitle>
        <NuiCardDescription itemprop="description">A swivel chair.</NuiCardDescription>
      </NuiCardHeader>
    </NuiCard>
  </NuiLayout>
</template>

<script setup lang="ts">
import {
  NuiAvatarGroup,
  NuiCard,
  NuiCardDescription,
  NuiCardHeader,
  NuiCardTitle,
  NuiCheckboxGroup,
  NuiLayout,
  NuiList,
  NuiRadioGroup,
  NuiSidebar,
  NuiSidebarContent,
  NuiSidebarGroup,
  NuiStepper,
  NuiTabs,
  NuiTree,
  type NuiAvatarItem,
  type NuiListEntry,
  type NuiOption,
  type NuiStepperStepDescriptor,
  type NuiTabLinkDescriptor,
  type NuiTreeItem,
} from '../../../src';

const LINKS: readonly NuiListEntry[] = [
  { label: 'Docs', href: '#docs', attrs: { class: 'from-link', rel: 'help' } },
  { label: 'Note', attrs: { lang: 'en' } },
];

const NODES: readonly NuiTreeItem[] = [{ value: 'src', label: 'src', attrs: { title: 'Sources' } }];

const STEPS: readonly NuiStepperStepDescriptor[] = [
  { value: 'cart', label: 'Cart', attrs: { class: 'from-step', itemprop: 'step' } },
  { value: 'pay', label: 'Pay' },
];

const TABS: readonly NuiTabLinkDescriptor[] = [
  { to: '#docs', label: 'Docs', attrs: { hreflang: 'en' } },
];

const PEOPLE: readonly NuiAvatarItem[] = [
  { key: 'a', name: 'Alice Brown', attrs: { itemprop: 'author' } },
];

const PAYMENTS: readonly NuiOption[] = [
  { value: 'card', label: 'Card', attrs: { class: 'from-radio', autocomplete: 'off' } },
];

const CHANNELS: readonly NuiOption[] = [
  { value: 'mail', label: 'Mail', attrs: { class: 'from-box', translate: 'no' } },
];
</script>
