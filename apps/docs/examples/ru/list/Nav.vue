<template>
  <NuiList variant="nav" label="Разделы" class="w-full max-w-60">
    <NuiListItem
      :icon="Inbox"
      label="Входящие"
      :badge="2"
      :current="section === 'inbox'"
      interactive
      @click="section = 'inbox'"
    />
    <NuiListItem
      :icon="FileText"
      label="Документы"
      :current="section === 'documents'"
      interactive
      @click="section = 'documents'"
    />
    <NuiListItem
      :icon="Users"
      label="Команда"
      :current="section === 'team'"
      interactive
      @click="section = 'team'"
    />
    <NuiListItem
      :icon="Settings"
      label="Настройки"
      shortcut="mod+shift+s"
      :current="section === 'settings'"
      interactive
      @click="section = 'settings'"
    />
  </NuiList>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { FileText, Inbox, Settings, Users } from '@lucide/vue';
import { NuiList, NuiListItem } from '@numior/kit';

const section = ref('inbox');
</script>
