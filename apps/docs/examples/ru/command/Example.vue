<template>
  <NuiCommand :items="commands" class="w-full max-w-md" />
</template>

<script setup lang="ts">
import { NuiCommand, type NuiCommandSource } from '@numior/kit';

const commands: NuiCommandSource = [
  {
    label: 'Файл',
    items: [
      { value: 'document', label: 'Создать документ', icon: 'plus' },
      { value: 'folder', label: 'Открыть папку', icon: 'folder-open' },
    ],
  },
  {
    label: 'Вид',
    items: [
      { value: 'theme', label: 'Тёмная тема', icon: 'moon' },
      { value: 'fullscreen', label: 'Во весь экран', icon: 'maximize' },
    ],
  },
];
</script>
