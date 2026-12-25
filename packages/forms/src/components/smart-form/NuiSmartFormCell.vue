<template>
  <div class="nui-smart-form__cell" :style="{ '--_area': area }">
    <NuiFormField
      :form="scope"
      :name="split.key"
      :label="entry.label"
      :description="entry.description"
      :required="entry.required"
      :disabled="entry.disabled"
      :readonly="entry.readonly"
      :group="entry.group"
      :rules="entry.rules"
      :validate-on="entry.validateOn"
      :keep-value="entry.keepValue"
    >
      <template #default="{ field, error, invalid, touched, pending }">
        <component :is="toRaw(entry.component)" v-bind="{ ...controlProps, ...bindModel(field) }">
          <template v-if="fieldSlot" #default>
            <component :is="fieldSlot" v-bind="{ error, invalid, touched, pending, row }" />
          </template>
        </component>
      </template>
    </NuiFormField>
    <component :is="afterSlot" v-if="afterSlot" :row="row" />
  </div>
</template>

<script setup lang="ts" generic="T extends object">
import { computed, toRaw } from 'vue';
import { FORM_HOST } from '../../form/form-context';
import type { FieldScopeBinding } from '../form-field/form-field.types';
import NuiFormField from '../form-field/NuiFormField.vue';
import { slotNameOf } from './items';
import { recordScope, splitPath } from './scope';
import type { NuiSmartFormCellProps } from './smart-form.types';

const { form, entry, path, area, row, slots } = defineProps<NuiSmartFormCellProps<T>>();

const { values } = form[FORM_HOST].engine;

const split = computed(() => splitPath(path));

const scope = computed(() => recordScope(form, path, entry));

const slotName = computed(() => slotNameOf(path));

const fieldSlot = computed(() => slots[slotName.value]);

const afterSlot = computed(() => slots[`${slotName.value}:after`]);

const controlProps = computed(() =>
  typeof entry.props === 'function' ? entry.props(values) : (entry.props ?? {}),
);

const bindModel = (field: FieldScopeBinding<unknown>): Record<string, unknown> => {
  const model = entry.model ?? 'modelValue';

  return {
    name: field.name,
    [model]: field.modelValue,
    [`onUpdate:${model}`]: field['onUpdate:modelValue'],
  };
};
</script>
