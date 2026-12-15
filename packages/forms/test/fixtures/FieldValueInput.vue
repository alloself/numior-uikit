<template>
  <input :name="path" :value="value" />
</template>

<script setup lang="ts" generic="F extends object, B, K extends BranchKey<B>">
import { useField, type BranchKey, type FormBranch } from '../../src';

const { form, name } = defineProps<{
  form: FormBranch<F, B>;
  name: K;
}>();

const { path, value } = useField(() => name, { form: () => form });
</script>
