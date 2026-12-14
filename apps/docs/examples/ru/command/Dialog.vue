<template>
  <div class="flex flex-col items-start gap-3">
    <NuiButton variant="outline" tone="neutral" @click="open = true">
      Палитра команд <NuiKbd keys="mod+j" size="sm" variant="plain" />
    </NuiButton>
    <NuiCommandDialog
      v-model:open="open"
      :items="commands"
      hotkey="mod+j"
      @select="last = $event.label"
    />
    <p v-if="last" class="m-0 text-sm text-muted-foreground">Команда «{{ last }}» выполнена.</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Download, Settings } from '@lucide/vue';
import { NuiButton, NuiCommandDialog, NuiKbd, type NuiCommandSource } from '@numior/kit';

const open = ref(false);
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
