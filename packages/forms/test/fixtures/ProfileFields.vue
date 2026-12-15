<template>
  <form>
    <FieldValueInput :form="form" name="email" />
    <FieldValueInput :form="form.at('address')" name="city" />
  </form>
</template>

<script setup lang="ts">
import { useForm } from '../../src';
import FieldValueInput from './FieldValueInput.vue';

interface ProfileValues {
  email: string;
  address: { city: string };
}

const form = useForm<ProfileValues>({
  initialValues: { email: 'ann@example.com', address: { city: 'Paris' } },
  onSubmit: () => undefined,
});
</script>
