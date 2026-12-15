# useForm

`useForm(options)` создаёт форму `@numior/kit/forms`: начальные значения, схему или правила
проверки и обработчик отправки. Используйте его вместе с `NuiForm` или со своей разметкой.

`useField` подключает к форме одно поле, а `useFieldArray` — список повторяющихся групп полей,
оба без `NuiFormField`. `useFormContext` возвращает форму, переданную через `provideForm`.

<Example name="form/Lines" />

## Сигнатура

<SignatureReference :names="['useForm', 'UseFormOptions', 'FormContext', 'useField', 'UseFieldOptions', 'FormField', 'useFieldArray', 'UseFieldArrayOptions', 'FieldArray', 'useFormContext']" />

## Использование

```ts
import { required, useField, useForm } from '@numior/kit/forms';

interface Subscription {
  email: string;
}

const form = useForm<Subscription>({
  initialValues: { email: '' },
  rules: { email: [required()] },
  onSubmit: (_values, { snapshot }) => api.subscribe(snapshot),
});

const email = useField('email', { form });
```

Тип значений указывайте явно: из `{ book: null, tags: [] }` TypeScript выведет только `null` и
пустой список.

`email.value` — значение поля, `email.setValue(value)` его меняет.

`email.binding` содержит `modelValue`, `onUpdate:modelValue` и `onBlur`: передайте его
контролу через `v-bind`. `email.errorMessage` — первая ошибка поля. `email.meta.touched` равен
`true`, если поле теряло фокус, `email.meta.dirty` — если значение изменилось.

### Ключ или путь

Поля называются ключом своего уровня: `useField('email', { form })`. Ключи следующего уровня даёт
ветка формы:

- `form.at('address')` — вложенный объект;
- `form.at('shipping', () => ({ city: '', zip: '' }))` — объект, которого может не быть: второй
  аргумент возвращает пустое значение;
- `row.form` — строка из `useFieldArray`;
- `form.at('payment').narrow((value) => value.kind === 'card', () => ({ kind: 'card', number: '' }))`
  — один вариант объединения и его пустое значение.

Методы формы и правила `useForm({ rules })` принимают путь от корня: `'address.city'`,
`'lines.0.sku'`. Ключ, в котором есть точка, записывается в скобках: `'["utm.source"]'`.

### Методы формы

| Метод или свойство               | Что делает                                       |
| -------------------------------- | ------------------------------------------------ |
| `values`                         | текущие значения, только для чтения              |
| `setFieldValue(path, value)`     | меняет одно значение                             |
| `setValues(values)`              | меняет несколько значений сразу                  |
| `validate({ paths, silent })`    | проверяет форму или часть полей                  |
| `setFieldError`, `setErrors`     | показывают ошибки у полей                        |
| `isFieldDirty`, `isFieldTouched` | говорят, менялось ли поле и был ли в нём фокус   |
| `focusField(path)`               | ставит фокус в поле                              |
| `submit()`, `resetForm()`        | отправляют форму и возвращают начальные значения |

`form.meta.value.valid` равен `true`, когда значения проходят проверку, даже если ошибки ещё не
показаны. Пока идут асинхронные проверки, `validating` равен `true`, а во время отправки —
`pending`.

Компоненты форм и проверка описаны на страницах [Form](/components/form) и
[Валидация форм](/guide/forms-validation).
