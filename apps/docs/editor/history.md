# Версии

Сохраняйте версии документа и возвращайтесь к любой из них.

<Example name="collaboration/History" />

Поправьте описание, сохраните версию и откройте «Размеры», чтобы увидеть изменения.

## Хранение версий

Храните версии у себя и передайте адаптер: `versions` отдаёт список, `load` — документ версии,
`save` сохраняет текущий документ.

<SignatureReference :names="['HistoryAdapter', 'DocumentVersion']" />

Без `save` кнопки «Сохранить версию» в панели нет, и версии создаёт только сервер, например раз в
час. Название из `label` выводится в первой строке, а дата — рядом с именем автора.

## Подключение панели

Передайте адаптер в `useEditorHistory`, а результат — в `NuiEditorHistory`:

```vue
<template>
  <NuiEditor ref="editor" v-model="document" format="json" label="Описание товара" />
  <NuiEditorHistory :history="history" />
</template>

<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue';
import { NuiEditorHistory, useEditorHistory } from '@numior/kit/collaboration/vue';
import type { DocJSON } from '@numior/kit/editor-core';
import { NuiEditor, type NuiEditorApi } from '@numior/kit/editor';
import { shopHistory } from './shop-history';

const document = shallowRef<DocJSON>();
const editor = useTemplateRef<{ editor: NuiEditorApi }>('editor');
const api = computed(() => editor.value?.editor);

const history = useEditorHistory({
  doc: 'oslo-chair',
  user: { id: 'anna', name: 'Анна Титова' },
  adapter: shopHistory,
  editor: () => api.value,
});
</script>
```

Версии в панели идут от новых к старым. Открытая версия показана только для чтения и отмечает, что
поменялось с предыдущей. «Показать изменения» выключает отметки.

Восстановление — одна правка документа: её отменяет Ctrl+Z, а соавторы получают её, как любую
другую.

<SignatureReference :names="['useEditorHistory', 'UseEditorHistoryOptions', 'CollabHistory']" />

## Потерянные значения

Передайте в панель `alternatives` из `useCollabEditor`, чтобы видеть перезаписанные значения:

```vue
<NuiEditorHistory :history="history" :alternatives="alternatives" />
```

Когда двое одновременно меняют одно значение, например ячейку таблицы, остаётся то, что сервер
записал последним. Перезаписанное значение видно в панели под списком версий: его можно вернуть,
показать в документе или скрыть. Набор текста к таким значениям не относится: одновременные правки
сливаются, и остаются обе.

Без хранилища перезаписанное значение видит только тот, чья правка победила. Чтобы его видели все,
добавьте в адаптер истории `alternatives` и передайте этот адаптер в `useCollabEditor`:

```ts
const adapter: HistoryAdapter = {
  versions,
  load,
  alternatives: { list, add, remove, subscribe },
};

const { alternatives } = useCollabEditor({
  doc: 'oslo-chair',
  user,
  schema,
  transport,
  editor: () => api.value,
  history: adapter,
});
```

«Вернуть» и «Скрыть» убирают значение у всех участников. Пока сервер не принял значение, его хранит
вкладка, а с [`@numior/kit/offline`](/editor/offline) — ещё и браузер. Неудачный запрос повторяется
сам.

Что нужно от сервера:

- `add` с известным `id` или с `id` уже убранного значения ничего не меняет и отвечает успехом.
- `remove` значения, которого нет, тоже отвечает успехом.
- `list` после `add` возвращает добавленное.
- Читать список может тот, кто читает документ, менять — тот, кто его правит.

<SignatureReference :names="['AlternativesAdapter', 'AlternativeEvent', 'CollabAlternative']" />

## API

<ApiReference name="NuiEditorHistory" />
