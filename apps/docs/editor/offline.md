# Офлайн

Правки без связи сохраняются в браузере и уходят на сервер, когда связь вернётся.

<Example name="collaboration/Connection" />

Выключите связь, поправьте текст в обеих панелях и включите её.

Пока у Марии нет связи, её правки копятся во вкладке. Когда связь возвращается, клиент получает
правки Анны, переносит свои поверх них и отправляет. Без копии в браузере эти правки есть только в
памяти вкладки.

## Хранение правок в браузере

Передайте `offlinePersistence` в `useCollabEditor`:

```ts
import { useCollabEditor } from '@numior/kit/collaboration/vue';
import { contentSchema } from '@numior/kit/content';
import { offlinePersistence } from '@numior/kit/offline';

const collab = useCollabEditor({
  doc: 'oslo-chair',
  user: { id: 'anna', name: 'Анна Титова' },
  schema: contentSchema,
  transport,
  editor: () => api.value,
  persistence: offlinePersistence('oslo-chair', { schema: contentSchema }),
});
```

В IndexedDB лежат копия документа, журнал правок, неотправленные правки и перезаписанные значения.
После перезагрузки документ открывается из копии даже без сети и с тем же id клиента. Неотправленные
правки уходят, когда сервер ответит.

Сервер хранит журнал не вечно, в готовой комнате — 30 дней. Кто был без сети дольше, увидит свои
неотправленные правки в документе только для чтения и сможет их скопировать.

После 500 шагов журнал сворачивается в копию документа. Если браузер не принял запись, она
повторяется через 1, 2, 4 секунды и так далее, но не реже раза в 30 секунд. Пока запись не удалась,
правки есть только в памяти вкладки.

Кнопка «Открыть заново» после сбоя удаляет и сохранённые неотправленные правки.

Когда пользователь выходит из аккаунта, удалите копию через `deleteOfflineDocument('oslo-chair')`.
Копию в браузере хранит только редактор: у книги в `useCollabWorkbook` её нет.

<SignatureReference :names="['offlinePersistence', 'OfflinePersistenceOptions', 'OfflineStoreOptions']" />

## Одна вкладка пишет

Копию документа ведёт одна вкладка, остальные вкладки с тем же документом работают без неё.
Состояние копии приходит в `onState`, а показывать ли его, решает приложение:

```ts
import { ref } from 'vue';
import { OfflineCopy, offlinePersistence } from '@numior/kit/offline';

const copy = ref<OfflineCopy>();

const persistence = offlinePersistence('oslo-chair', {
  schema: contentSchema,
  onState: (state) => {
    copy.value = state;
  },
});
```

| Состояние     | Что с копией                                                         |
| ------------- | -------------------------------------------------------------------- |
| `kept`        | Эта вкладка пишет копию                                              |
| `failing`     | Браузер не принял запись, правки пока только в памяти вкладки        |
| `elsewhere`   | Копию ведёт другая вкладка, эта работает без неё                     |
| `unavailable` | В браузере нет ни Web Locks, ни `BroadcastChannel`: копия не пишется |

## Новая версия схемы

Передайте `migrations`, когда схема документа меняется с выпуском приложения:

```ts
const persistence = offlinePersistence('oslo-chair', {
  schema: contentSchema,
  migrations: [{ subject: 'schema', from: 4, to: 5, document: upgradeDocument, step: upgradeStep }],
});
```

Копия помнит версии схемы и плагинов из `plugins`, с которыми её записали. В `subject` стоит
`schema` для схемы документа или имя плагина из `plugins`.

Миграции срабатывают до входа на сервер. `document` переводит сохранённый документ, а `step` —
каждый сохранённый шаг. Для шага, который перевести нельзя, `step` возвращает `undefined`.

Если подходящей миграции нет, документ открывается только для чтения, а неотправленные правки
остаются на устройстве. Причину объясняет `report` из `useCollabEditor`, а показывает её
`NuiCollabReport`:

```vue
<NuiCollabReport v-if="report !== undefined" :report="report" />
```

## API

<ApiReference name="NuiCollabReport" />
