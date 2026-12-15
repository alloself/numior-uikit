<template>
  <NuiField
    ref="field"
    :id="id"
    :label="label"
    :description="description"
    :error="control.errorMessage.value"
    :required="required"
    :disabled="isDisabled"
    :readonly="isReadonly"
    :group="group"
    :reserve-error="reservesError"
    @focusout="onFocusout"
  >
    <template v-if="$slots.label" #label>
      <slot name="label" />
    </template>
    <slot v-bind="scope" />
    <template v-if="$slots.description" #description>
      <slot name="description" />
    </template>
  </NuiField>
</template>

<script setup lang="ts" generic="F extends object, B, K extends BranchKey<B>">
import { computed, useTemplateRef } from 'vue';
import { provideDraftCommits } from '@numior/primitives';
import { NuiField } from '@numior/vue';
import { useField } from '../../field/use-field';
import type { BranchInput, BranchKey, BranchValue } from '../../form/branch.types';
import { useFormScope } from '../form/form-scope';
import { focusControl } from './focus-control';
import type { FieldScopeBinding, NuiFormFieldProps } from './form-field.types';

const {
  name,
  form,
  id,
  label,
  description,
  required = undefined,
  disabled = undefined,
  readonly = undefined,
  group = false,
  reserveError = undefined,
  keepValue = undefined,
  rules,
  validateOn,
  debounce,
} = defineProps<NuiFormFieldProps<F, B, K>>();

const fieldRef = useTemplateRef<InstanceType<typeof NuiField>>('field');
const formScope = useFormScope();
const drafts = provideDraftCommits();

const root = (): HTMLElement | null => {
  const element: unknown = fieldRef.value?.$el;
  return element instanceof HTMLElement ? element : null;
};

const isDisabled = computed(() => disabled ?? formScope?.disabled.value ?? false);
const isReadonly = computed(() => readonly ?? formScope?.readonly.value ?? false);
const reservesError = computed(() => reserveError ?? formScope?.reserveError.value ?? false);

const control = useField(() => name, {
  form: () => form,
  rules: () => rules,
  validateOn: () => validateOn,
  debounce: () => debounce,
  keepValue: () => keepValue,
  label: () => label,
  element: root,
  focus: () => focusControl(root()),
  flush: () => drafts.commitAll(),
  disabled: () => isDisabled.value,
  readonly: () => isReadonly.value,
});

const scope = computed(() => ({
  field: {
    name: control.path.value,
    modelValue: control.value.value,
    'onUpdate:modelValue': control.binding['onUpdate:modelValue'],
  } satisfies FieldScopeBinding<BranchValue<B, K>, BranchInput<B, K>>,
  value: control.value.value,
  setValue: control.binding['onUpdate:modelValue'],
  error: control.errorMessage.value,
  invalid: control.errors.value.length > 0,
  touched: control.meta.touched,
  pending: control.meta.pending,
}));

const within = (node: unknown): boolean => node instanceof Node && root()?.contains(node) === true;

const onFocusout = (event: FocusEvent): void => {
  if (within(event.relatedTarget)) {
    return;
  }
  if (event.relatedTarget !== null) {
    void control.handleBlur();
    return;
  }

  queueMicrotask(() => {
    if (within(document.activeElement)) {
      return;
    }

    void control.handleBlur();
  });
};
</script>
