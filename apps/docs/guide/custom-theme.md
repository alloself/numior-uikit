# Своя тема

Тема Numior UI — ключи блока `@theme` в CSS-файле с Tailwind: цвета, скругление, шрифт и детали.
По шагам ниже собирается тема этого сайта, под шагом видно, что он меняет. Готовую тему можно
собрать и в [конструкторе](/theme/).

:::: steps

### Подключение темы

Блок `@theme` ставится в тот CSS-файл, где подключён Tailwind, после темы Numior UI:

```css
@import 'tailwindcss';
@import '@numior/kit/tailwind/theme.css';
@import '@numior/kit/styles.css';

@theme {
}
```

Пока блок пуст, компоненты выглядят в базовой теме. Ключи из следующих шагов получат и компоненты,
и классы Tailwind вроде `bg-primary`.

### Акцент

Цвет роли задаёт ключ `--color-primary`. Значение пишется в `light-dark()`: первое для светлой
схемы, второе для тёмной.

```css preview
@theme {
  --color-primary: light-dark(#ae3f10, #e0561a);
  --color-primary-foreground: light-dark(#f3f2ef, #030304);
  --color-primary-soft-foreground: light-dark(#7a2c04, #ff713c);
}
```

Подпись на заливке, наведение, нажатие, фокус и мягкий фон рассчитываются из `--color-primary`
сами, поэтому цвет задаётся непрозрачным. Если рассчитанный цвет не подходит, задайте его ключ.
Так тема сайта берёт для подписи свой почти белый и почти чёрный и затемняет текст на мягком фоне.

Подпись браузер выбирает по контрасту APCA: белую или тёмную с оттенком заливки, смотря какая
читается лучше. На среднем по яркости цвете обе читаются слабее, и мелкий текст на нём проверьте
глазами.

### Поверхности и текст

Фон страницы, карточек и полей, цвета текста и рамок тоже пишутся парами для двух схем:

```css preview
@theme {
  --color-surface: light-dark(#f3f2ef, #030304);
  --color-surface-muted: light-dark(#e9e8e5, #151414);
  --color-surface-elevated: light-dark(#faf9f6, #1d1b1b);
  --color-foreground: light-dark(#151414, #f3f2ef);
  --color-muted-foreground: light-dark(#5a5655, #9b9797);
  --color-border: light-dark(#d5d4d1, #2c2929);
  --color-border-field: light-dark(#d5d4d1, #2c2929);
}
```

Без своих значений текст и рамки берут ступени серой шкалы. Их оттенок задаёт один ключ
`--color-gray`.

Остальные ключи поверхностей, текста и вторичных ролей собраны в
[файле темы сайта](#файл-темы-этого-сайта).

### Скругление и шрифт

Скругления считаются от одного ключа, шрифт называет другой:

```css preview
@theme {
  --radius-base: 0.25rem;
  --font-sans: 'Manrope Variable', ui-sans-serif, system-ui, sans-serif;
  --font-mono: 'JetBrains Mono Variable', ui-monospace, monospace;
}
```

От `--radius-base` зависят остальные скругления: `sm` вдвое меньше, `lg` в полтора раза больше,
`xl` вдвое больше. Строки меню, выпадающих списков и палитры команд повторяют внутренний угол слоя:
из его скругления вычтены рамка и отступ. Своё значение задаёт ключ `--radius-layer-row`.

Тема только называет семейство, файлы шрифта ставятся пакетом вроде
`@fontsource-variable/manrope`.

### Детали

Подписи групп в списках, маркер списков в тексте и кольцо фокуса полей тоже заданы ключами темы:

```css preview
@theme {
  --caption-transform: uppercase;
  --tracking-caption: 0.16em;
  --caption-open: '[ ';
  --caption-close: ' ]';
  --prose-marker: square;
  --field-ring-width: 0px;
}
```

С `--field-ring-width: 0px` поле в фокусе меняет цвет рамки и не рисует кольцо снаружи. Все ключи
собраны в [справочнике токенов](/theme/tokens).

::::

## Сравнение с базовой темой

<ThemeCompare name="GuideTheme" />

Слева пример без своих ключей, справа он же в теме этого сайта.

## Классы Tailwind

Тема и есть настройка Tailwind, повторять её отдельно не нужно. Классы `bg-surface-elevated`,
`text-muted-foreground`, `border` и `rounded-lg` в примере выше читают те же ключи и меняются
вместе с темой.

```vue
<section class="rounded-lg border bg-surface-elevated p-5 shadow-sm">
  <p class="text-sm text-muted-foreground">Пётр Волков · Москва</p>
  <NuiButton>Подтвердить заказ</NuiButton>
</section>
```

Как подключить пресет, описано в руководстве [Tailwind](/guide/tailwind).

## Тема для части страницы

Чтобы оформить темой один блок, задайте его цвета на своём классе и добавьте блоку класс
`nui-theme--accent`:

```css
.promo {
  --color-primary: light-dark(#0f766e, #5eead4);
}
```

```html
<section class="promo nui-theme--accent">
  <NuiButton>Забрать скидку</NuiButton>
</section>
```

Класс `nui-theme--accent` пересчитывает от цветов блока подпись на заливке и ступени шкалы: у
`primary`, `success`, `warning`, `error`, `info` и у серого `--color-gray`. Без класса подпись и
ступени остаются от темы страницы, а с ними мягкий фон, цветной текст и цветные рамки.

Правило класса лежит в `accents.css`, его подключение показано в руководстве
[Темы оформления](/guide/theming#подключение).

Фокус и наведение заливки рассчитаются от цветов блока и без этого класса. Любой рассчитанный
цвет блок может задать сам, например `--color-primary-foreground` или
`--color-primary-soft-foreground`.

Цвета, заданные вручную в теме страницы, действуют и в блоке. Исключение — подпись `primary`: её
класс считает заново. Остальные такие цвета задайте блоку ещё раз, если тема страницы ему не
подходит.

Текст и рамки блока остаются от темы страницы, даже если у него свой `--color-gray`. Для другого
оттенка задайте блоку `--color-foreground` и `--color-muted-foreground` для текста, `--color-border`,
`--color-border-field` и `--color-border-strong` для рамок.

Чтобы блок стал тёмным на светлой странице, добавьте ему класс `nui-theme--dark`.

## Файл темы этого сайта

Так выглядит тема, в которой вы читаете документацию:

<<< @/guide/snippets/numior-theme.css

На сайте эти значения стоят на классе `docs-theme--numior` у `<html>`. Мягкий текст и подсветку
строки кода там задают ключи `--color-theme-soft-foreground` и `--color-theme-syntax-highlight`:
готовый акцент внутри страницы их сбрасывает. Акцент, выбранный в шапке, снимает и сам класс.
