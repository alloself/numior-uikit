# useMicrodata

`useMicrodata(own)` сообщает, нужно ли компоненту выдавать микроразметку schema.org. Используйте
его в своих компонентах, чтобы они слушались той же настройки, что и компоненты Numior UI.

Ответ берётся из значения `own`, затем из настройки `microdata`. Если нет ни того, ни другого,
разметка выключена. `provideMicrodata(enabled)` задаёт настройку всему, что внутри компонента.

## Сигнатура

<SignatureReference :names="['useMicrodata', 'provideMicrodata']" />

## Использование

```vue
<template>
  <article v-bind="scope">
    <h2 :itemprop="marked ? 'headline' : undefined">{{ title }}</h2>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useMicrodata } from '@numior/kit';

const { title, microdata = undefined } = defineProps<{
  title: string;
  microdata?: boolean | undefined;
}>();

const marked = useMicrodata(() => microdata);

const scope = computed(() =>
  marked.value ? { itemscope: true, itemtype: 'https://schema.org/Article' } : {},
);
</script>
```

`useMicrodata` возвращает `ComputedRef<boolean>`. Какие компоненты Numior UI выдают разметку сами
и куда попадают ваши атрибуты, описано в руководстве [Микроразметка](/guide/microdata).
