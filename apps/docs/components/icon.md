# Icon

Иконка по имени или из вашего компонента.

<Example name="icon/Basic" />

Каждая иконка загружается отдельно, когда понадобится впервые. Размер иконки — 1,15 от размера
шрифта с округлением до 2 пикселей, цвет — как у текста рядом.

## Установка

```ts
import { NuiIcon } from '@numior/kit';
```

## Использование

Выберите имя иконки из списка, все иконки показаны в [таблице ниже](#имена-иконок).

<Configurator name="NuiIcon" />

## Примеры

### Своя иконка

Передайте компонент в `icon`.

<Example name="icon/Custom" />

Иконку из `@lucide/vue` импортируйте и передайте так же: `<NuiIcon :icon="Save" />`.

### Смена иконки

Задайте `swap`, чтобы новая иконка вырастала на месте прежней.

<Example name="icon/Swap" />

Прежняя иконка при этом уходит в размытие. У кнопки то же делает `swapIcon`.

### Свои иконки в компонентах

Передайте свои иконки в `icons` плагина `createNuiConfig`.

```ts
import { createApp } from 'vue';
import { createNuiConfig, lazyIcon } from '@numior/kit';
import CheckIcon from './icons/CheckIcon.vue';

createApp(App)
  .use(
    createNuiConfig({
      icons: {
        check: CheckIcon,
        loader: lazyIcon(() => import('./icons/SpinnerIcon.vue')),
      },
    }),
  )
  .mount('#app');
```

Заменятся только перечисленные иконки, остальные останутся из Lucide. `lazyIcon` включает ленивую
загрузку: браузер скачает файл иконки, когда она впервые понадобится.

### Имена иконок

Найдите имя по названию или по иконке Lucide.

<IconReference />

## Доступность

Экранный диктор иконку не читает. Если кнопка состоит из одной иконки, задайте ей `aria-label`.

## API

<ApiReference name="NuiIcon" />
