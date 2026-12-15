<template>
  <NuiForm :form="form">
    <NuiFieldArray v-slot="{ row }" :form="form" name="tags" label="Tags" :new-row="newTag">
      <NuiFormField
        v-slot="{ field }"
        :form="form.at('tags')"
        :name="row.index"
        label="Tag"
        :rules="[required()]"
      >
        <NuiInput v-bind="field" :model-value="field.modelValue ?? ''" />
      </NuiFormField>
    </NuiFieldArray>
  </NuiForm>
</template>

<script setup lang="ts">
import { NuiInput } from '@numior/vue';
import { NuiFieldArray, NuiForm, NuiFormField, required, useForm } from '../../src';
import type { Tagged } from './scenes.types';

const { tags } = defineProps<{ tags: readonly string[] }>();

const newTag = (): string => '';

const form = useForm<Tagged>({ initialValues: { tags: [...tags] } });

defineExpose({ form });
</script>
