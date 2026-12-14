<template>
  <NuiCard>
    <NuiCardHeader>
      <NuiCardTitle>Recent files</NuiCardTitle>
    </NuiCardHeader>
    <NuiCardContent class="flex flex-col gap-3">
      <NuiToggleGroup
        v-model="filter"
        :items="filters"
        variant="segmented"
        size="sm"
        required
        label="Which files to show"
      />
      <NuiTable
        :columns="columns"
        :rows="rows"
        :get-key="keyOf"
        :column-menu="false"
        label="Recent files"
        size="sm"
      >
        <template #cell-access="{ row }">
          <NuiBadge :tone="ACCESS_TONES[row.access]" size="sm">
            {{ ACCESS[row.access] }}
          </NuiBadge>
        </template>
      </NuiTable>
    </NuiCardContent>
  </NuiCard>
</template>

<script setup lang="ts">
import { take } from 'lodash-es';
import { computed, ref } from 'vue';
import {
  NuiBadge,
  NuiCard,
  NuiCardContent,
  NuiCardHeader,
  NuiCardTitle,
  NuiToggleGroup,
  type NuiToggleItem,
  type NuiTone,
} from '@numior/kit';
import { NuiTable, type NuiTableColumn } from '@numior/kit/table';

type Access = 'private' | 'team' | 'link';

interface RecentFile {
  readonly name: string;
  readonly kind: 'document' | 'sheet';
  readonly access: Access;
  readonly size: number;
}

const ACCESS: Record<Access, string> = {
  private: 'Only me',
  team: 'Team',
  link: 'Anyone with the link',
};

const ACCESS_TONES: Record<Access, NuiTone> = {
  private: 'neutral',
  team: 'info',
  link: 'warning',
};

const ALL = 'all';

const SHOWN = 5;

const files: readonly RecentFile[] = [
  { name: 'Quarterly report.pdf', kind: 'document', access: 'team', size: 2480000 },
  { name: 'Work plan.xlsx', kind: 'sheet', access: 'team', size: 860000 },
  { name: 'Meeting notes.docx', kind: 'document', access: 'private', size: 48000 },
  { name: 'Yearly budget.xlsx', kind: 'sheet', access: 'link', size: 1320000 },
  { name: 'Partner deck.pdf', kind: 'document', access: 'link', size: 5600000 },
  { name: 'On-call schedule.xlsx', kind: 'sheet', access: 'private', size: 94000 },
  { name: 'Launch guide.docx', kind: 'document', access: 'team', size: 212000 },
  { name: 'Task list.xlsx', kind: 'sheet', access: 'team', size: 36000 },
];

const size = new Intl.NumberFormat('en-US', {
  style: 'unit',
  unit: 'kilobyte',
  maximumFractionDigits: 0,
});

const filters: readonly NuiToggleItem[] = [
  { value: ALL, label: 'All' },
  { value: 'document', label: 'Documents' },
  { value: 'sheet', label: 'Sheets' },
];

const columns: NuiTableColumn<RecentFile>[] = [
  {
    key: 'name',
    label: 'Name',
    type: 'text',
    width: 160,
    flex: 1,
    value: 'name',
  },
  {
    key: 'access',
    label: 'Access',
    type: 'text',
    width: 130,
    value: (row) => ACCESS[row.access],
  },
  {
    key: 'size',
    label: 'Size',
    type: 'number',
    width: 96,
    value: 'size',
    format: (value) => size.format(value / 1000),
  },
];

const filter = ref<string | null>(ALL);

const rows = computed(() =>
  take(
    files.filter((file) => filter.value === ALL || file.kind === filter.value),
    SHOWN,
  ),
);

const keyOf = (file: RecentFile): string => file.name;
</script>
