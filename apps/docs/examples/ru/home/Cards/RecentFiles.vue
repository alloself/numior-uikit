<template>
  <NuiCard>
    <NuiCardHeader>
      <NuiCardTitle>Недавние файлы</NuiCardTitle>
    </NuiCardHeader>
    <NuiCardContent class="flex flex-col gap-3">
      <NuiToggleGroup
        v-model="filter"
        :items="filters"
        variant="segmented"
        size="sm"
        required
        label="Какие файлы показать"
      />
      <NuiTable
        :columns="columns"
        :rows="rows"
        :get-key="keyOf"
        :column-menu="false"
        label="Недавние файлы"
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
  private: 'Только я',
  team: 'Команда',
  link: 'По ссылке',
};

const ACCESS_TONES: Record<Access, NuiTone> = {
  private: 'neutral',
  team: 'info',
  link: 'warning',
};

const ALL = 'all';

const SHOWN = 5;

const files: readonly RecentFile[] = [
  { name: 'Отчёт за квартал.pdf', kind: 'document', access: 'team', size: 2480000 },
  { name: 'План работ.xlsx', kind: 'sheet', access: 'team', size: 860000 },
  { name: 'Протокол встречи.docx', kind: 'document', access: 'private', size: 48000 },
  { name: 'Бюджет на год.xlsx', kind: 'sheet', access: 'link', size: 1320000 },
  { name: 'Презентация для партнёров.pdf', kind: 'document', access: 'link', size: 5600000 },
  { name: 'Расписание дежурств.xlsx', kind: 'sheet', access: 'private', size: 94000 },
  { name: 'Инструкция по запуску.docx', kind: 'document', access: 'team', size: 212000 },
  { name: 'Список задач.xlsx', kind: 'sheet', access: 'team', size: 36000 },
];

const size = new Intl.NumberFormat('ru-RU', {
  style: 'unit',
  unit: 'kilobyte',
  maximumFractionDigits: 0,
});

const filters: readonly NuiToggleItem[] = [
  { value: ALL, label: 'Все' },
  { value: 'document', label: 'Документы' },
  { value: 'sheet', label: 'Таблицы' },
];

const columns: NuiTableColumn<RecentFile>[] = [
  {
    key: 'name',
    label: 'Название',
    type: 'text',
    width: 160,
    flex: 1,
    value: 'name',
  },
  {
    key: 'access',
    label: 'Доступ',
    type: 'text',
    width: 130,
    value: (row) => ACCESS[row.access],
  },
  {
    key: 'size',
    label: 'Размер',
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
