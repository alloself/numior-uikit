<template>
  <NuiList variant="outline" label="Recent files" class="w-full max-w-sm">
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
  { anchor: 'report', name: 'Quarterly report.pdf', note: 'Modified today, 2.4 MB' },
  { anchor: 'plan', name: 'Work plan.xlsx', note: 'Modified yesterday, 860 KB' },
  { anchor: 'minutes', name: 'Meeting notes.docx', note: 'Modified on December 12, 48 KB' },
];
</script>
