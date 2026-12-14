<template>
  <NuiSelect
    v-model:values="owners"
    :options="people"
    label="Handle returns"
    placeholder="Pick team members"
    multiple
    selection-view="chips"
    clearable
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { NuiSelect } from '@numior/kit';
import { team } from '#demo/team';

const owners = ref(['anna', 'igor']);

const people = team.map((person) => ({
  value: person.id,
  label: person.name,
  description: person.role,
}));
</script>
