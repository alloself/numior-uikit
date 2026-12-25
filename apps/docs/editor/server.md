# Сервер

Сервер ваш: редактор знает только транспорт и протокол сообщений.

Участник применяет свои правки сразу и отправляет их серверу. Сервер проверяет каждую правку на
своей копии документа, записывает в журнал и рассылает остальным.

Опоздавшую правку сервер переносит через чужие, и все получают одинаковый документ. Автор получает
записанные шаги, и они заменяют отправленные.

Транспорт и протокол открыты. Напишите сервер на любом языке и разместите где угодно, а на Node
соберите его из готовой комнаты.

## Транспорт

Транспорт доставляет сообщения между редактором и сервером. Это объект с одним методом
`open(listener)`: клиент вызывает его при подключении и передаёт слушателя. `open` возвращает
соединение с методами `send(message)` и `close()`, а о событиях сообщает слушателю:

| Событие слушателя | Когда вызывать                                                     |
| ----------------- | ------------------------------------------------------------------ |
| `opened()`        | Соединение готово, клиент сразу отправляет `hello`                 |
| `message(value)`  | Пришло сообщение, передайте разобранный JSON, поля проверит клиент |
| `closed()`        | Связь пропала, клиент переподключится сам                          |

События могут прийти в любой момент, даже до того, как `open` вернёт соединение. Транспорт обязан
сохранять порядок сообщений внутри одного соединения.

Так устроен `webSocketTransport` из `@numior/kit/collaboration`:

```ts
import type { CollabTransport } from '@numior/kit/collaboration';

const parsed = (data: unknown): unknown => {
  if (typeof data !== 'string') {
    return undefined;
  }
  try {
    return JSON.parse(data);
  } catch {
    return undefined;
  }
};

export const webSocketTransport = (url: string | URL): CollabTransport => ({
  open: (listener) => {
    const socket = new WebSocket(url);

    socket.addEventListener('open', () => {
      listener.opened();
    });

    socket.addEventListener('message', (event) => {
      listener.message(parsed(event.data));
    });

    socket.addEventListener('close', () => {
      listener.closed();
    });

    return {
      send: (message) => {
        socket.send(JSON.stringify(message));
      },
      close: () => {
        socket.close();
      },
    };
  },
});
```

По тому же образцу пишется транспорт поверх Socket.IO, WebRTC или соединения, которое приложение
уже держит. Передайте его в `transport` у `useCollabEditor`.

После обрыва клиент ждёт и снова вызывает `open`, пауза растёт с 200 мс до 10 с. Эти границы меняет
опция `retry` у `createCollabClient`, а у `useCollabEditor` такой опции нет.

<SignatureReference :names="['CollabTransport', 'TransportListener', 'TransportConnection']" />

## Протокол

Одно сообщение — один JSON-объект, вид сообщения задаёт поле `kind`. По WebSocket каждое сообщение
идёт отдельным текстовым кадром.

| Сообщение клиента | Поля                                   | Смысл                                                                 |
| ----------------- | -------------------------------------- | --------------------------------------------------------------------- |
| `hello`           | `doc`, `clientId`, `version`, `schema` | Вход в документ, `version: null` просит снимок                        |
| `steps`           | `seq`, `version`, `steps`              | Пачка правок, написанных от версии `version`, `seq` вернётся в ответе |
| `pull`            | `from`                                 | Прислать журнал начиная с версии `from`                               |
| `presence`        | `state`                                | Где сейчас участник, любой JSON, `null` убирает его                   |
| `ping`            | —                                      | Проверка связи, когда сервер давно молчит                             |

| Сообщение сервера | Поля                                    | Смысл                                                                                                    |
| ----------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `welcome`         | `version`, `presence`, `snapshot?`      | Ответ на `hello`, снимок — если клиент его просил                                                        |
| `accepted`        | `seq`, `version`, `steps?`              | Пачка записана, `steps` — шаги после переноса                                                            |
| `rejected`        | `seq`, `reason`, `version`              | Пачка не записана: `stale` или `invalid`, `version` — текущая версия                                     |
| `steps`           | `version`, `clientId`, `steps`, `sent?` | Шаги из журнала для остальных, `version` — версия до первого шага                                        |
| `presence`        | `clientId`, `state`                     | Присутствие другого участника, `null` — участник ушёл                                                    |
| `pong`            | —                                       | Ответ на `ping`                                                                                          |
| `error`           | `code`                                  | `schema` — схема не совпала, `outdated` — правок с этой версии уже нет, `protocol` — нарушение протокола |

`sent` — сколько шагов автор прислал до переноса. По этому числу он узнаёт свою пачку, если связь
оборвалась раньше ответа `accepted`.

Версия документа — число всех записанных шагов, вместе с удалёнными из журнала. Снимок документа редактора — это то, что возвращает
`toJSON` из `@numior/kit/editor-core`. Присутствие серверу читать не нужно: он передаёт его
остальным как есть.

### Что делает сервер

1. Обрабатывает сообщения одного документа строго по очереди. Проверка версии и запись в журнал —
   одна неделимая операция.
2. На `hello` сверяет `schema` с документом. Если схемы разные, отвечает `error` с кодом `schema`,
   иначе отвечает `welcome`.
3. Если в `hello` пришёл `clientId`, который уже есть в комнате, обрывает старое соединение.
   Остальные получают его присутствие со значением `null`.
4. На `steps` от текущей версии применяет шаги, отвечает `accepted` и рассылает `steps` остальным.
   Если хоть один шаг не подходит, отвечает `rejected` с причиной `invalid` и не записывает всю
   пачку.
5. На `steps` от старой версии переносит пачку через пропущенные шаги, записывает её и возвращает
   записанные шаги в `accepted`. Если перенести нельзя, отвечает `rejected` с причиной `stale`.
6. Проверяет каждый шаг по схеме и применяет к своей копии документа до записи. Шагам клиента не
   доверяет.
7. На `pull` отправляет сообщениями `steps` все шаги начиная с `from`. Если `from` больше текущей
   версии, это ошибка `protocol`.
8. На `presence` запоминает состояние и передаёт его остальным. Когда участник отключается,
   рассылает `state: null`.
9. На `ping` сразу отвечает `pong`. Закрывает молчащие соединения, иначе курсор ушедшего участника
   останется у остальных.
10. Отвечает `error` с кодом `protocol` на сообщение, которое не разобрать, и на второй `hello`.
11. Удаляет шаги только с начала журнала и не меняет версии. Клиенту, который просит удалённую часть,
    отвечает `error` с кодом `outdated`. Снимок для новых участников хранит не старше начала журнала.

Типы всех сообщений экспортирует `@numior/kit/collaboration`: `ClientMessage`, `ServerMessage` и вложенные
в них. `parseClientMessage` из `@numior/kit/collaboration/room` проверяет поля сообщения клиента,
`parseServerMessage` — сообщения сервера. Для сообщения не по формату обе возвращают `undefined`.

<SignatureReference :names="['parseClientMessage', 'parseServerMessage']" />

## Сервер на Node

Соберите сервер из `createRoom` и `editorAuthority`: комната держит участников одного документа и
выполняет протокол, а `editorAuthority` проверяет правки по схеме.

Вызывайте `join` с первым сообщением `hello`, `receive` — на каждое следующее, `leave` — когда
соединение закрылось. Пример с пакетом `ws`:

```ts
import { WebSocketServer, type RawData } from 'ws';
import {
  ClientMessageKind,
  ServerErrorCode,
  ServerMessageKind,
  type ServerMessage,
} from '@numior/kit/collaboration';
import {
  createRoom,
  editorAuthority,
  parseClientMessage,
  type Room,
  type RoomAuthority,
  type RoomPeer,
} from '@numior/kit/collaboration/room';
import { readDocument } from './documents';

const UNREADABLE = 1008;

const REPLACED = 4001;

const authorities = new Map<string, RoomAuthority>();

const rooms = new Map<string, Room>();

const roomOf = (doc: string): Room => {
  const known = rooms.get(doc);

  if (known !== undefined) {
    return known;
  }

  const authority = editorAuthority(readDocument(doc));
  const room = createRoom(authority);

  authorities.set(doc, authority);
  rooms.set(doc, room);
  return room;
};

const parsed = (data: RawData): unknown => {
  try {
    return JSON.parse(data.toString());
  } catch {
    return undefined;
  }
};

const server = new WebSocketServer({ port: 4175 });

server.on('connection', (socket) => {
  let session: { readonly room: Room; readonly peer: RoomPeer } | undefined;

  const send = (message: ServerMessage) => {
    socket.send(JSON.stringify(message));
  };

  socket.on('message', (data) => {
    const message = parseClientMessage(parsed(data));

    if (message === undefined) {
      send({ kind: ServerMessageKind.Error, code: ServerErrorCode.Protocol });
      socket.close(UNREADABLE);
      return;
    }
    if (session !== undefined) {
      session.room.receive(session.peer, message);
      return;
    }
    if (message.kind !== ClientMessageKind.Hello) {
      return;
    }

    const room = roomOf(message.doc);

    const peer: RoomPeer = {
      clientId: message.clientId,
      send,
      drop: () => {
        socket.close(REPLACED);
      },
    };

    session = room.join(peer, message) ? { room, peer } : undefined;
  });

  socket.on('close', () => {
    session?.room.leave(session.peer);
  });
});
```

Первое сообщение клиента — `hello` с ключом документа, по нему сервер выбирает комнату.
`parseClientMessage` проверяет поля сообщения по протоколу. На сообщение, которое не разбирается,
сервер отвечает ошибкой `protocol` и закрывает соединение.

`readDocument` читает документ из вашей базы и возвращает его как `Doc`, например через
`fromHTML(contentSchema, html)`. Время от времени сохраняйте `snapshot()` каждого документа:

```ts
import { writeDocument } from './documents';

const saveDocuments = () => {
  for (const [doc, authority] of authorities) {
    writeDocument(doc, authority.snapshot());
  }
};

setInterval(saveDocuments, 30_000);
```

Комната держит журнал правок в памяти процесса и после перезапуска сервера начинает с версии 0.
Вкладки, которые знали более новую версию, получат сбой `diverged` и откроют документ заново кнопкой
«Открыть заново».

Правки старше 30 дней комната удаляет: они уже вошли в документ. Срок задаёт `keepLog` в
миллисекундах:

```ts
const room = createRoom(authority, { keepLog: 90 * 24 * 60 * 60 * 1000 });
```

Кто был без сети дольше, получает документ с сервера заново. Если у него остались неотправленные
правки, документ откроется только для чтения с причиной `outdated`, чтобы их можно было скопировать.

Если журнал должен сохраняться после перезапуска, напишите комнату по [протоколу](#протокол) и
храните журнал в базе.

<SignatureReference :names="['createRoom', 'RoomOptions', 'Room', 'RoomPeer']" />

### Проверка правок

Каждую пачку правок комната передаёт объекту `RoomAuthority`. В его поле `schema` — имя и версия
схемы, их комната сверяет с `hello`, а `snapshot` отдаёт документ новым участникам. `apply`
применяет шаги к своей копии документа и возвращает `false`, если шаг не подходит: пачка отклоняется
как `invalid`.

Необязательный `rebase` переносит опоздавшую пачку через пропущенные шаги и возвращает записанные.
Без него комната отвечает на такую пачку `stale`, а клиент догоняет журнал и отправляет её снова.

`editorAuthority` проверяет документы редактора, `workbookAuthority` — книги. Для своего вида
документа напишите свой объект с теми же методами.

`editorAuthority` переносит опоздавшую правку через 4096 последних шагов. Окно меняет опция
`window`: правку старше окна клиент переносит сам и отправляет снова.

<SignatureReference :names="['RoomAuthority', 'editorAuthority', 'EditorAuthorityOptions']" />

### Книга

Для документов книги передайте в комнату `workbookAuthority` из `@numior/kit/spreadsheet/core`:

```ts
import { createRoom } from '@numior/kit/collaboration/room';
import { workbookAuthority } from '@numior/kit/spreadsheet/core';

const room = createRoom(workbookAuthority([{ kind: 'addSheet', name: 'Лист1', index: 0 }]));
```

Комната та же, меняется только проверка правок. Шаги, которые передаются в `workbookAuthority`,
строят начальную книгу. Для сохранённой книги их возвращает `bookSteps(book, calculator)` из той же
точки входа.

Подключение книги на клиенте описано на странице
«[Книга](/components/spreadsheet#совместная-работа)».

## Проверка доступа

В протоколе нет токенов и прав: `hello` называет только документ и клиента. Определите пользователя
по запросу на соединение, например по cookie или параметру адреса:

```ts
import type { IncomingMessage } from 'node:http';
import { mayOpen, userOf } from './users';

const FORBIDDEN = 4401;

const allowed = (request: IncomingMessage, doc: string): boolean => {
  const user = userOf(request.headers.cookie);

  return user !== undefined && mayOpen(user, doc);
};
```

Возьмите `request` вторым аргументом обработчика `connection` и проверьте его на `hello`, до входа в
комнату:

```ts
if (!allowed(request, message.doc)) {
  socket.close(FORBIDDEN);
  return;
}
```

`clientId` присылает браузер, поэтому его связь с пользователем храните на сервере.

Закрытое соединение клиент принимает за обрыв связи и пробует подключиться снова с растущей паузой.

## Комната в странице

Создайте комнаты в памяти страницы через `createLoopback`, когда сервер не нужен: в демо и тестах.

```ts
import { createLoopback, editorAuthority } from '@numior/kit/collaboration/room';
import { contentSchema } from '@numior/kit/content';
import { fromHTML } from '@numior/kit/editor-core';

const loopback = createLoopback({
  authorityFor: () => editorAuthority(fromHTML(contentSchema, '<p>Кресло «Осло»</p>')),
  latency: 80,
});

const annaLink = loopback.link();
const mariaLink = loopback.link();
```

Каждый `link()` — транспорт одного участника, его передают в `transport` у `useCollabEditor`.
Сообщения идут через JSON и таймер, как по сети, а `latency` задаёт задержку в миллисекундах.
`setOnline(false)` обрывает связь участника, `setOnline(true)` возвращает её.

<SignatureReference :names="['createLoopback', 'LoopbackOptions', 'LoopbackLink']" />

## Yjs

Подключите `yjsBinding` из `@numior/kit/collaboration/yjs`, если документы уже хранятся в Yjs.
Документ хранится в `Y.Doc`, а доставку правок и сервер выбираете вы. Протокол этой страницы здесь
не нужен: шагов и журнала нет.

Yjs в Numior UI не входит, установите его самостоятельно:

::: code-group

```sh [pnpm]
pnpm add yjs
```

```sh [npm]
npm install yjs
```

```sh [yarn]
yarn add yjs
```

```sh [bun]
bun add yjs
```

:::

```ts
import { computed, useTemplateRef } from 'vue';
import * as Y from 'yjs';
import { editorLink, yjsBinding } from '@numior/kit/collaboration/yjs';
import { contentSchema } from '@numior/kit/content';
import type { NuiEditorApi } from '@numior/kit/editor';

const editor = useTemplateRef<{ editor: NuiEditorApi }>('editor');

const api = computed(() => editor.value?.editor);

const ydoc = new Y.Doc();

const binding = yjsBinding(ydoc, 'document', {
  schema: contentSchema,
  ...editorLink(() => api.value),
});
```

`editorLink` берёт у ручки редактора состояние и отправку правок. Стенд без редактора передаёт `getState` и
`dispatch` сам.

Передайте редактору `binding.plugin` в `plugins` и `binding.ids` в `ids`, `useCollabEditor` здесь не
нужен:

```vue
<NuiEditor ref="editor" :plugins="[binding.plugin]" :ids="binding.ids" />
```

У каждой связки свой префикс id, поэтому абзацы двух людей, нажавших Enter одновременно, получают
разные id. Редактор, который создаёт id сам, связка в Yjs не пишет и бросает ошибку.

Пустой `Y.Doc` заполняет `seed(doc)`, а `read()` читает из него документ для редактора.

`Y.Doc` держат вне реактивного состояния: в обычной константе, в `shallowRef` или под `markRaw`.
Через прокси Vue Yjs не находит свои типы и бросает ошибку, когда кодирует обновление.

Второй аргумент — имя документа в `Y.Doc`. Блоки лежат в `Y.Map` с этим именем, каждый под своим id,
а порядок блоков верхнего уровня — в `Y.Array` с именем `document:order`.

Строка блока — `Y.XmlText`, у контейнера свой список id детей. Тип блока лежит в поле `nui:type`,
у абзаца этого поля нет.

Перенос блока переставляет id в списках, а сам блок не трогает: текст, который соавтор набирает
в переносимом блоке, остаётся на месте.

Если двое одновременно перенесли один блок в разные места, он остаётся на первом из них по порядку
документа. Блок, перенесённый в цитату, которую соавтор в это же время удалил, встаёт в конец документа.

Первая запись кладёт имя и версию схемы в `Y.Map` с именем `document:meta`. Связка со схемой другого
имени или версии документ не пишет и не чинит, а показывает правки соавторов, пока они подходят к её
схеме.

Если дерево Yjs не подходит к схеме или схема документа другая, связка вызывает `onInvalid` и ничего
в него не пишет: закройте редактор для правки. Курсоров соавторов и списка участников связка не даёт,
а `destroy()` отписывает её от `Y.Doc`.

### Уплотнение документа

`Y.Doc` помнит историю правок. Удалённый блок остаётся в нём записью, поэтому документ, который долго
правили, растёт и дольше открывается. Когда в комнате никого нет, документ записывают заново: читают
его и заполняют им пустой `Y.Doc`.

```ts
import * as Y from 'yjs';
import { yjsBinding } from '@numior/kit/collaboration/yjs';

const idle = { getState: () => undefined, dispatch: () => undefined };

const compacted = (stored: Uint8Array): Uint8Array => {
  const old = new Y.Doc();

  Y.applyUpdate(old, stored);

  const doc = yjsBinding(old, 'document', { schema: contentSchema, ...idle }).read();

  if (doc === undefined) {
    return stored;
  }

  const fresh = new Y.Doc();

  yjsBinding(fresh, 'document', { schema: contentSchema, ...idle }).seed(doc);
  return Y.encodeStateAsUpdate(fresh);
};
```

Сохранённую копию заменяют результатом. У нового документа нет общей истории со старым, и обновление
старого к нему не применяют: блоки задвоятся. Поэтому клиент, который открыл документ до
уплотнения, загружает его заново, а его неотправленные правки пропадают.

Документ на 10 000 блоков после 68 807 правок трёх авторов уплотнение сжимает с 3,9 до 3,1 МБ. Записей
Yjs в нём становится вдвое меньше, и вход живой связкой ускоряется с 200 до 120 мс.

<SignatureReference
  :names="['yjsBinding', 'YjsBindingOptions', 'YjsBinding', 'editorLink', 'YjsEditor', 'YjsEditorLink']"
/>
