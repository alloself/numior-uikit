<template>
  <NuiCommand :items="commands" class="w-full max-w-md" />
</template>

<script setup lang="ts">
import { NuiCommand, type NuiCommandSource } from '@numior/kit';

const commands: NuiCommandSource = [
  {
    label: 'File',
    items: [
      { value: 'document', label: 'New document', icon: 'plus' },
      { value: 'folder', label: 'Open a folder', icon: 'folder-open' },
    ],
  },
  {
    label: 'View',
    items: [
      { value: 'theme', label: 'Dark theme', icon: 'moon' },
      { value: 'fullscreen', label: 'Full screen', icon: 'maximize' },
    ],
  },
];
</script>
