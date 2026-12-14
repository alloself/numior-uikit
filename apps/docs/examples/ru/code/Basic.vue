<template>
  <NuiCode :code="source" title="main.ts" language="ts" line-numbers :highlight="[3]" />
</template>

<script setup lang="ts">
import { NuiCode } from '@numior/kit';

const source = [
  "import { NuiButton } from '@numior/kit';",
  '',
  "const label = ref('Сохранить');",
  'const loading = ref(false);',
].join('\n');
</script>
