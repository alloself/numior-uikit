<template>
  <section class="nui-collab-comments" :aria-label="text.comments">
    <h2 class="nui-collab-comments__title">{{ text.comments }}</h2>

    <NuiBanner v-if="comments.failed.value" tone="error" :title="text.failed" />

    <NuiEmpty v-if="comments.threads.value.length === 0" size="sm" hide-icon :title="text.empty" />

    <ol v-else class="nui-collab-comments__list">
      <li v-for="thread in comments.threads.value" :key="thread.id">
        <NuiEditorCommentThread
          :comments="comments"
          :thread="thread"
          :text="text"
          :time-of="timeOf"
        />
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import { NuiBanner, NuiEmpty } from '@numior/vue';
import { useCollabTexts } from './use-collab-texts';
import type { NuiEditorCommentsProps } from './collab.types';
import NuiEditorCommentThread from './NuiEditorCommentThread.vue';

const { comments, labels } = defineProps<NuiEditorCommentsProps>();

const { text, timeOf } = useCollabTexts(() => labels);
</script>
