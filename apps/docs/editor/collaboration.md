# Совместная работа

Несколько человек правят один документ и видят курсоры друг друга.

<Example name="collaboration/TwoPanes" />

Печатайте в одной панели — текст и курсор появятся в другой.

## Установка

```ts
import { NuiCollabPresence } from '@numior/kit/collaboration/vue';
```

Стили `@numior/kit/collaboration` рисуют курсоры соавторов, отметки комментариев и панель версий.

## Подключение

### Транспорт

Создайте транспорт до сервера, который задаёт порядок правок:

```ts
import { webSocketTransport } from '@numior/kit/collaboration';

const transport = webSocketTransport('wss://shop.example.com/collab');
```

Каждое сообщение уходит кадром WebSocket с JSON внутри. Примеры на этих страницах обходятся без
сервера: комнату в памяти страницы создаёт `createLoopback`, о нём на странице
[«Сервер»](/editor/server#комната-в-странице).

<SignatureReference name="webSocketTransport" />

### Подключение документа

Передайте в `useCollabEditor` ключ документа, автора, схему, транспорт и редактор:

```ts
import { computed, useTemplateRef } from 'vue';
import { useCollabEditor } from '@numior/kit/collaboration/vue';
import { contentSchema } from '@numior/kit/content';
import type { NuiEditorApi } from '@numior/kit/editor';

const editor = useTemplateRef<{ editor: NuiEditorApi }>('editor');
const api = computed(() => editor.value?.editor);

const { ready, document, plugins, ids, peers, status, readOnly, failure, rejoin } = useCollabEditor(
  {
    doc: 'oslo-chair',
    user: { id: 'anna', name: 'Анна Титова' },
    schema: contentSchema,
    transport,
    editor: () => api.value,
  },
);
```

Все, кто открыл один `doc`, правят один документ, а имя из `user` видят соавторы. Композабл
подключается при монтировании компонента и отдаёт документ с плагинами для редактора, соавторов и
состояние связи.

### Редактор после загрузки документа

Выводите редактор после `ready` и передайте ему документ, плагины и `ids`:

```vue
<template>
  <NuiEditor
    v-if="ready"
    ref="editor"
    v-model="document"
    format="json"
    label="Описание товара"
    :plugins="plugins"
    :ids="ids"
    :readonly="readOnly"
  />
</template>
```

Документ и его версию присылает сервер, поэтому до ответа редактору нечего показать. Свойства
`plugins` и `ids` редактор читает один раз, при монтировании.

`ids` даёт новым блокам id с меткой вкладки: блоки двух авторов не получат одинаковых id, и сервер
не отвергнет правку.

### Участники

Поставьте `NuiCollabCarets` в слот `overlay`, а `NuiCollabPresence` — над редактором:

```vue
<template>
  <NuiCollabPresence :peers="peers" />
  <NuiEditor
    v-if="ready"
    ref="editor"
    v-model="document"
    format="json"
    :plugins="plugins"
    :ids="ids"
  >
    <template #overlay>
      <NuiCollabCarets :peers="peers" :editor="api" />
    </template>
  </NuiEditor>
</template>
```

У курсора соавтора флажок с именем, а его выделение подсвечено тем же цветом. Один из восьми цветов
графиков выбирается по id пользователя, поэтому у человека он один во всех вкладках. Две вкладки
одного человека показывают один аватар.

## Связь и сбои

Покажите состояние связи из `status`: `connecting`, `online`, `offline` или `failed`.

```ts
import { computed } from 'vue';
import { CollabStatusKind, type CollabStatus } from '@numior/kit/collaboration';
import { NuiTone } from '@numior/kit';

const STATES: Readonly<Record<CollabStatus['kind'], { text: string; tone: NuiTone }>> = {
  [CollabStatusKind.Connecting]: { text: 'Подключение', tone: NuiTone.Neutral },
  [CollabStatusKind.Online]: { text: 'В сети', tone: NuiTone.Success },
  [CollabStatusKind.Offline]: { text: 'Нет связи', tone: NuiTone.Warning },
  [CollabStatusKind.Failed]: { text: 'Сбой', tone: NuiTone.Error },
};

const state = computed(() => STATES[status.value.kind]);
```

```vue
<NuiBadge :tone="state.tone" variant="soft">{{ state.text }}</NuiBadge>
```

Без связи правки копятся во вкладке, а клиент сам переподключается и отправляет их. Живой пример с
переключателем связи — на странице [«Офлайн»](/editor/offline).

Статус `failed` значит, что правки больше не уходят. Редактор переходит в режим чтения, а `failure`
хранит число неотправленных правок и причину:

| Причина    | Когда                                                                     |
| ---------- | ------------------------------------------------------------------------- |
| `schema`   | На странице и на сервере разные схемы документа                           |
| `outdated` | Человек был без сети дольше, чем сервер хранит правки                     |
| `invalid`  | Сервер отклонил одну из правок                                            |
| `protocol` | Сервер нарушил протокол или прислал сообщение, которое клиент не разобрал |
| `diverged` | Клиент знает более новую версию, чем сервер                               |
| `document` | Снимок или правка с сервера не подошли к локальной копии                  |

Покажите причину и кнопку «Открыть заново» через `NuiCollabFailure`:

```vue
<NuiCollabFailure v-if="failure !== undefined" :failure="failure" @rejoin="rejoin" />
```

Кнопка вызывает `rejoin`: неотправленные правки пропадают, а документ загружается с сервера. Для
причины `schema` кнопки нет: помогает только перезагрузка страницы.

После сбоя клиент сам заново не входит, чтобы правки не пропали без ведома человека. Исключение —
`outdated` без неотправленных правок: документ открывается заново сам. Если человек в это время
заполняет поле, например пишет комментарий, он увидит причину и кнопку.

## Ограничения

- Каждая вкладка входит со своим `clientId`, и `useCollabEditor` создаёт его сам. Второе соединение
  с тем же `clientId` выбивает первое.
- Текст, набранный внутри фрагмента, который в это время удалил соавтор, пропадает вместе с
  фрагментом.
- Сервер переносит опоздавшую правку не дальше чем через 4096 последних шагов. Правку постарше
  клиент получает обратно, догоняет журнал и отправляет снова.

Книгу правят вместе через `useCollabWorkbook`, её подключение описано на странице
«[Книга](/components/spreadsheet#совместная-работа)».

## API

<ApiReference :names="['NuiCollabCarets', 'NuiCollabPresence', 'NuiCollabFailure']" />

<SignatureReference :names="['useCollabEditor', 'UseCollabEditorOptions', 'CollabEditor']" />
