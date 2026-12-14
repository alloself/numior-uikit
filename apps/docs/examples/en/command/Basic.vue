<template>
  <div class="flex flex-col gap-3 w-full max-w-md">
    <NuiCommand :items="commands" @select="last = $event.label">
      <template #footer>
        <span class="text-xs text-muted-foreground">
          <NuiKbd keys="arrowup" size="sm" /> <NuiKbd keys="arrowdown" size="sm" /> navigate,
          <NuiKbd keys="enter" size="sm" /> select
        </span>
      </template>
    </NuiCommand>
    <p v-if="last" class="m-0 text-sm text-muted-foreground">“{{ last }}” is done.</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Download, Settings } from '@lucide/vue';
import { NuiCommand, NuiKbd, type NuiCommandSource } from '@numior/kit';

const last = ref('');

const commands: NuiCommandSource = [
  {
    label: 'File',
    items: [
      { value: 'document', label: 'New file', icon: 'plus', shortcut: 'mod+shift+o' },
      {
        value: 'export',
        label: 'Export to PDF',
        icon: Download,
        description: 'The whole current document',
      },
    ],
  },
  {
    label: 'Edit',
    items: [
      { value: 'find', label: 'Find in document', icon: 'search', keywords: ['search'] },
      {
        value: 'import',
        label: 'Insert from a file',
        icon: 'upload',
        description: 'Needs write access',
        disabled: true,
      },
    ],
  },
  {
    label: 'View',
    items: [
      { value: 'settings', label: 'Settings', icon: Settings, shortcut: 'mod+shift+s' },
      { value: 'theme', label: 'Dark theme', icon: 'moon', shortcut: 'mod+shift+t' },
    ],
  },
];
</script>
