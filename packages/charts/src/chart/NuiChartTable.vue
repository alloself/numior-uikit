<template>
  <div
    class="nui-chart__data"
    :class="{ 'nui-chart__data--shown': shown }"
    :role="shown ? 'group' : undefined"
    :aria-labelledby="shown ? captionId : undefined"
    :tabindex="shown ? 0 : undefined"
  >
    <table class="nui-chart__table">
      <caption :id="shown ? captionId : undefined" class="nui-chart__caption">
        {{
          label
        }}
      </caption>
      <thead>
        <tr>
          <th v-for="(title, index) in table.head" :key="index" scope="col">{{ title }}</th>
        </tr>
      </thead>
      <tbody v-for="group in table.groups" :key="group.id">
        <tr v-for="(row, index) in group.rows" :key="index">
          <th scope="row">{{ row.title }}</th>
          <td v-for="(cell, column) in row.cells" :key="column">{{ cell }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue';
import { chartTable } from './chart-table';
import type { NuiChartTableProps } from './chart.types';

const { spec, label, locale, categoryName, categoryTitle, seriesTitle, sizeTitle, shown } =
  defineProps<NuiChartTableProps>();

const captionId = useId();

const table = computed(() =>
  chartTable(spec, { locale, categoryName, categoryTitle, seriesTitle, sizeTitle }),
);
</script>
