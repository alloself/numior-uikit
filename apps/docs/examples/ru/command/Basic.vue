<template>
  <div class="flex flex-col gap-3 w-full max-w-md">
    <NuiCommand :items="commands" @select="last = $event.label">
      <template #footer>
        <span class="text-xs text-muted-foreground">
          <NuiKbd keys="arrowup" size="sm" /> <NuiKbd keys="arrowdown" size="sm" /> навигация,
          <NuiKbd keys="enter" size="sm" /> выбрать
        </span>
      </template>
    </NuiCommand>
    <p v-if="last" class="m-0 text-sm text-muted-foreground">Команда «{{ last }}» выполнена.</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Download, Settings } from '@lucide/vue';
import { NuiCommand, NuiKbd, type NuiCommandSource } from '@numior/kit';

const last = ref('');

const commands: NuiCommandSource = [
  {
    label: 'Файл',
    items: [
      { value: 'document', label: 'Новый файл', icon: 'plus', shortcut: 'mod+shift+o' },
      {
        value: 'export',
        label: 'Экспорт в PDF',
        icon: Download,
        description: 'Текущий документ целиком',
      },
    ],
  },
  {
    label: 'Правка',
    items: [
      { value: 'find', label: 'Найти в документе', icon: 'search', keywords: ['поиск'] },
      {
        value: 'import',
        label: 'Вставить из файла',
        icon: 'upload',
        description: 'Нужны права на запись',
        disabled: true,
      },
    ],
  },
  {
    label: 'Вид',
    items: [
      { value: 'settings', label: 'Настройки', icon: Settings, shortcut: 'mod+shift+s' },
      { value: 'theme', label: 'Тёмная тема', icon: 'moon', shortcut: 'mod+shift+t' },
    ],
  },
];
</script>
