# useMicrodata

`useMicrodata(own)` tells whether a component should emit schema.org microdata. Use it in your
own components so that they follow the same setting as Numior UI components.

The answer comes from the `own` value, then from the `microdata` setting. When there is neither,
the markup is off. `provideMicrodata(enabled)` sets the setting for everything inside a component.

## Signature

<SignatureReference :names="['useMicrodata', 'provideMicrodata']" />

## Usage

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

`useMicrodata` returns `ComputedRef<boolean>`. Which Numior UI components emit the markup
themselves and where your attributes land is covered in the [Microdata](/en/guide/microdata)
guide.
