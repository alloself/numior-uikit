<template>
  <NuiUpload
    v-model="photo"
    :upload="upload"
    :multiple="false"
    accept="image/png,image/jpeg"
    :max-size="2 * 1024 * 1024"
    label="Фото сотрудника"
    description="PNG или JPEG до 2 МБ"
  >
    <template #activator="{ open, attrs, preview }">
      <NuiAvatar :src="preview" name="Анна Титова" size="xl" />
      <NuiButton variant="outline" tone="neutral" size="sm" v-bind="attrs" @click="open">
        {{ preview ? 'Сменить фото' : 'Выбрать фото' }}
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
