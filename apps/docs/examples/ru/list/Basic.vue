<template>
  <NuiList variant="outline" label="Недавние файлы" class="w-full max-w-sm">
    <NuiListItem
      v-for="file in files"
      :key="file.anchor"
      :icon="FileText"
      :label="file.name"
      :description="file.note"
      :href="`#${file.anchor}`"
    />
  </NuiList>
</template>

<script setup lang="ts">
import { FileText } from '@lucide/vue';
import { NuiList, NuiListItem } from '@numior/kit';

const files = [
  { anchor: 'report', name: 'Отчёт за квартал.pdf', note: 'Изменён сегодня, 2,4 МБ' },
  { anchor: 'plan', name: 'План работ.xlsx', note: 'Изменён вчера, 860 КБ' },
  { anchor: 'minutes', name: 'Протокол встречи.docx', note: 'Изменён 12 декабря, 48 КБ' },
];
</script>
