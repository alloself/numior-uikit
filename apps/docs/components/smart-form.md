# Smart form

Форма, которую `NuiSmartForm` собирает из списка полей вместе с подписями, ошибками, сеткой и
кнопкой отправки.

<Example name="smart-form/Customer" />

## Установка

```ts
import { NuiSmartForm, formConfig, useForm } from '@numior/kit/forms';
```

## Когда брать

Берите Smart form, когда форма состоит из обычных строк «подпись, поле, ошибка»:

- типовые формы вроде карточки клиента, настроек профиля или фильтров списка;
- формы, описание которых приходит с сервера в JSON, например анкеты из админки;
- формы с полями по условию, повторяемыми группами и шагами.

Нестандартную вёрстку, свои блоки между полями и поле, которое не ложится в сетку, собирайте
[обычной формой](/components/form) из `NuiForm` и `NuiFormField`. Обе формы работают на одной
`useForm`, поэтому при переходе от одной к другой проверка и отправка не меняются.

## Как устроена

Форма собирается из трёх частей:

- `useForm<Values>()` хранит значения, проверку и отправку;
- `formConfig<Values>()` выдаёт функции `field`, `section`, `array` и `group`, которыми вы
  описываете поля;
- `NuiSmartForm` получает форму в `form` и описание в `fields` и выводит их.

```vue
<template>
  <NuiSmartForm :form="form" :fields="fields" submit-label="Сохранить" />
</template>

<script setup lang="ts">
import { NuiInput } from '@numior/kit';
import { NuiSmartForm, email, formConfig, required, useForm } from '@numior/kit/forms';

interface Profile {
  name: string;
  email: string;
}

const { field } = formConfig<Profile>();

const fields = [
  field('name', NuiInput, { label: 'Имя', rules: [required()] }),
  field('email', NuiInput, { label: 'Почта', rules: [required(), email()] }),
];

const form = useForm<Profile>({
  initialValues: { name: '', email: '' },
  onSubmit: (_values, { snapshot }) => saveProfile(snapshot),
});
</script>
```

## Связь с useForm

`NuiSmartForm` только выводит форму, а живёт она в `useForm`. Значения, ошибки, отправка и сброс
работают так же, как в [обычной форме](/components/form#отправка). `onSubmit` получает значения
без скрытых полей, а `form.submit()` отправляет форму из кода.

Схема Zod, Valibot или ArkType и правила `useForm({ rules })` проверяют поля вместе с `rules` из
описания поля. Ошибки сервера, переданные в `setErrors` из `onSubmit`, встают под своими полями, а
ошибки без поля — в блок над формой.

## Примеры

### Форма по шагам

Передайте `steps` вместо `fields`.

<Example name="smart-form/Wizard" />

Кнопка «Далее» проверяет поля текущего шага и не пускает дальше, пока в них есть ошибки. К
пройденным шагам можно вернуться кликом по степперу. Открытый шаг хранится в `v-model:step`.

Кнопка последнего шага отправляет форму. Если при отправке ошибка нашлась на другом шаге, форма
откроет этот шаг. Шаг с `when: (values) => …` виден, пока условие возвращает `true`.

Экранный диктор объявляет каждый новый шаг, например «Шаг 2 из 3: Доставка».

### Фильтры в строку

Добавьте `inline`.

<Example name="smart-form/Inline" />

Поля встают в строку по ширине содержимого и переносятся, когда места не хватает, а с
`inline="grow"` растягиваются на всю ширину.

## Конфигурация

Поле описывает `field('email', Component, options)`: ключ значения в форме, компонент и
настройки. Настройки повторяют свойства `NuiFormField`, такие как `label`,
`description`, `required` и `rules`, и добавляют `props`, `when`, `area` и `model`.

`props` уходят в компонент и бывают объектом или функцией от значений формы, когда свойства
контрола зависят от других полей. TypeScript выводит тип значения из ключа и сверяет его с
моделью компонента. Если компонент хранит значение не в `v-model`, а в именованной модели,
укажите её: `model: 'values'`.

Для набора контролов, например радиокнопок, задайте `group: true`, и подпись станет заголовком
группы.

`section({ title, layout, fields })` выводит группу полей под общим заголовком, а `description`
добавляет под ним пояснение. `array('contacts', { newRow, fields })` выводит повторяемую
группу, как контакты в примере, с `min`, `max` и `reorderable` из `NuiFieldArray`. Поля одной
строки описывает отдельный `formConfig<Row>()`.

Поля вложенного объекта описывает `group('address', fields)` с полями из `formConfig<Address>()`.
Если объекта может не быть, третьим аргументом передайте функцию с его пустым значением.

Список простых значений, например `tags: string[]`, описывает одно поле с контролом на весь список:
`field('tags', NuiCombobox, { model: 'values', props: { multiple: true, options } })`.

## Условия и раскладка

Поле, секция или группа видны, пока их `when(values, row)` возвращает `true`. В строке повторяемой
группы `when` получает значения этой строки и саму строку. Скрытое поле не проверяется и не
отправляется, но его значение сохраняется и вернётся, когда поле появится снова.

Задайте `layout` форме, секции, шагу или строкам повторяемой группы. Он записывается как
CSS-свойство `grid-template-areas`, например `'"name email" "company company"'`. Имена областей —
пути полей с дефисом вместо точки (`address-city`) или их `area`.

У секции имя области — её `name` или `area`, а в повторяемой группе путь считается от строки. Строка
раскладки, в которой скрыты все поля, пропадает.

Если ширина формы меньше `36rem`, поля встают в одну колонку, поэтому одна форма подходит и для
диалога, и для телефона.

## Из JSON

`parseFormConfig(json, { controls })` собирает конфигурацию из JSON. В `controls` передайте набор
контролов, например `kitControls` из `@numior/kit/controls`: он сопоставляет строковый `type`
поля с компонентом.

```ts
import { kitControls } from '@numior/kit/controls';
import { FormConfigResultKind, parseFormConfig } from '@numior/kit/forms';

const parsed = parseFormConfig(await response.json(), { controls: kitControls });

if (parsed.kind === FormConfigResultKind.Ok) {
  fields.value = parsed.fields;
} else {
  report(parsed.issues);
}
```

Описание, которое прислал сервер, выглядит так:

```json
[
  {
    "kind": "field",
    "type": "text",
    "name": "name",
    "label": "Имя",
    "rules": [{ "rule": "required" }]
  },
  {
    "kind": "field",
    "type": "text",
    "name": "company",
    "label": "Компания",
    "when": { "path": "kind", "equals": "company" }
  }
]
```

Поле в JSON задают строковый `type` из набора контролов, путь `name`, например `address.city`,
`props`, `rules` и `when`. Секции и повторяемые группы получают `kind: "section"` и `kind: "array"`
и свои `fields`.

Правила `required`, `min`, `max`, `email` и `pattern` записываются объектами, например
`{ "rule": "min", "limit": 2 }`. Условие `when` — это `{ "path": "kind", "equals": "company" }` или
`{ "path": "delivery", "in": ["courier", "post"] }`.

`props` проверяет сам контрол из набора. Если тип неизвестен, `props` не прошли проверку или запись
не разобрать, вместо `fields` вернётся список `issues`. У каждой записи есть код ошибки `code` и
путь до неё `path`, например `fields.2.type`.

Правило `pattern`, у которого `source` — не регулярное выражение, тоже попадает в `issues`.
Путь ведёт до самого правила, например `fields.0.rules.1`.

`formConfig({ controls }).control('country', 'select', { props })` берёт компонент из
набора по ключу, и TypeScript знает типы его `props`. Значения полей из JSON имеют тип `unknown`,
потому что их форму определяет присланная конфигурация. Подробнее — в
[useControls](/composables/controls).

## Слоты

Слот с именем, равным пути поля, задаёт содержимое компонента, как радиокнопки `kind` в примере
или подпись флажка. В слот приходят `error`, `invalid`, `touched` и `pending`. В повторяемой
группе имя слота — путь без номера строки, например `contacts.phone`, и в слот приходит ещё `row`.

Слот с именем `путь:after`, например `email:after`, выводит своё содержимое под полем и тоже
получает `row`.

Слот `form-errors` заменяет блок ошибок над полями и получает `errors`.

Слот `actions` заменяет кнопки формы. В него приходят `submit`, `reset`, `pending` и `dirty`, а
в пошаговой форме ещё `step`, `first`, `last` и `back`.

## API

<ApiReference name="NuiSmartForm" />
