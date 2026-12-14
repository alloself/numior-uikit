<template>
  <NuiUpload
    v-model="photo"
    :upload="upload"
    :multiple="false"
    accept="image/png,image/jpeg"
    :max-size="2 * 1024 * 1024"
    label="Employee photo"
    description="PNG or JPEG up to 2 MB"
  >
    <template #activator="{ open, attrs, preview }">
      <NuiAvatar :src="preview" name="Anna Turner" size="xl" />
      <NuiButton variant="outline" tone="neutral" size="sm" v-bind="attrs" @click="open">
        {{ preview ? 'Change photo' : 'Choose photo' }}
      </NuiButton>
    </template>
  </NuiUpload>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import {
  NuiAvatar,
  NuiButton,
  NuiUpload,
  type NuiUploadAdapter,
  type NuiUploadItem,
} from '@numior/kit';

const photo = ref<NuiUploadItem<string>[]>([]);

const upload: NuiUploadAdapter<string> = async (file, { onProgress }) => {
  onProgress(1);
  return `https://files.example/${encodeURIComponent(file.name)}`;
};
</script>
