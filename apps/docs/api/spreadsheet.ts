import type { DocsMap } from '../.vitepress/reference/reference.types';

const docs: DocsMap = {
  NuiSpreadsheet: {
    props: {
      book: {
        ru: 'Книга из `createWorkbook()` или открытого файла. Правки меняют этот объект напрямую.',
        en: 'Book from `createWorkbook()` or an opened file. Edits change it in place.',
      },
      calculator: {
        ru: 'Вычислитель книги из `createCalculator(book)`. Без него компонент создаёт свой.',
        en: 'Calculator of the book from `createCalculator(book)`. Created automatically when omitted.',
      },
      label: {
        ru: 'Доступное имя таблицы.',
        en: 'Accessible name of the grid.',
      },
      locale: {
        ru: 'Язык формул и чисел: `RU_LOCALE` или `EN_LOCALE`. По умолчанию совпадает с языком приложения.',
        en: 'Language of formulas and numbers: `RU_LOCALE` or `EN_LOCALE`. Follows the app language by default.',
      },
      height: {
        ru: 'Высота компонента, любое значение CSS.',
        en: 'Height of the component, any CSS value.',
      },
      readonly: {
        ru: 'Запрещает правки, значения можно читать и копировать.',
        en: 'Turns editing off. Values can still be read and copied.',
      },
      formulaBar: {
        ru: 'Показывает поле адреса и строку формул.',
        en: 'Shows the name box and the formula bar.',
      },
      sheetTabs: {
        ru: 'Показывает вкладки листов.',
        en: 'Shows the sheet tabs.',
      },
      contextMenu: {
        ru: 'Добавляет свои пункты в меню ячейки. Получает `{ sheet, selection }`, возвращает пункты меню.',
        en: 'Adds items to the cell menu. Receives `{ sheet, selection }` and returns menu items.',
      },
      report: {
        ru: 'Отчёт об ограничениях открытого файла. Лист показывает его значком с поповером. Книга с `readOnly: true` открывается только для чтения.',
        en: 'Limitations report of an opened file. The sheet shows it as a badge with a popover. A book with `readOnly: true` opens read-only.',
      },
      fileBar: {
        ru: 'Показывает панель с именем файла, кнопками «Открыть» и «Сохранить» и включает `Ctrl+O` и `Ctrl+S`.',
        en: 'Shows the bar with the file name, Open and Save buttons, and turns on `Ctrl+O` and `Ctrl+S`.',
      },
      fileName: {
        ru: 'Имя файла на панели и при сохранении.',
        en: 'File name on the bar and when saving.',
      },
      source: {
        ru: 'Исходный пакет XLSX. Части файла, которые компонент не понимает, сохраняются из него без изменений.',
        en: 'Original XLSX package. Parts the component does not understand are saved from it unchanged.',
      },
      saveFile: {
        ru: 'Получает `{ name, bytes, report }` вместо скачивания файла браузером.',
        en: 'Receives `{ name, bytes, report }` instead of the browser downloading the file.',
      },
      peers: {
        ru: 'Кто ещё открыл книгу: результат `workbookPeers` из `onPresence` клиента. Выделение людей с текущего листа рисуется цветными рамками с именем.',
        en: 'Who else has the book open: the result of `workbookPeers` from the client `onPresence`. Selections of people on the shown sheet are drawn as colored frames with a name.',
      },
      collaboration: {
        ru: 'Документ совместной работы из `createWorkbookDocument`. Правки других людей появляются без события `change`.',
        en: 'Shared document from `createWorkbookDocument`. Edits by other people appear without a `change` event.',
      },
    },
    models: {
      'v-model:sheet': {
        ru: 'Номер показанного листа, начиная с нуля.',
        en: 'Index of the shown sheet, starting at zero.',
      },
      'v-model:selection': {
        ru: 'Активная ячейка `active` и выделенные диапазоны `ranges`.',
        en: 'Active cell `active` and selected ranges `ranges`.',
      },
    },
    events: {
      presence: {
        ru: 'Срабатывает, когда меняется место текущего пользователя в книге: `{ sheet, selection }` или `undefined`, пока лист не показан. Передайте его в `client.setPresence({ user, place })`.',
        en: 'Fires when your place in the book changes: `{ sheet, selection }`, or `undefined` while no sheet is shown. Pass it to `client.setPresence({ user, place })`.',
      },
      change: {
        ru: 'Срабатывает после каждой локальной правки и отмены. Передаёт `{ steps }`.',
        en: 'Fires after each local edit and undo, with `{ steps }`.',
      },
      refuse: {
        ru: 'Лист не выполнил действие. Передаёт `{ reason, message }`: причину из `NuiSpreadsheetRefusalReason` и текст, который лист показал заметкой.',
        en: 'The sheet did not apply an action. Carries `{ reason, message }`: a reason from `NuiSpreadsheetRefusalReason` and the text the sheet showed in its note.',
      },
      open: {
        ru: 'Срабатывает, когда файл открыт. Передаёт новые `book`, `calculator`, `report`, `source` и `fileName`.',
        en: 'Fires when a file is opened, with the new `book`, `calculator`, `report`, `source` and `fileName`.',
      },
      saved: {
        ru: 'Срабатывает после сохранения. Передаёт `{ name, bytes, report }`.',
        en: 'Fires after saving, with `{ name, bytes, report }`.',
      },
    },
    exposed: {
      refresh: {
        ru: 'Пересчитывает формулы и перерисовывает ячейки после изменения книги извне.',
        en: 'Recalculates formulas and redraws cells after the book changed from outside.',
      },
      apply: {
        ru: 'Применяет шаги книги как одну отменяемую правку. Возвращает `false`, если шаг не применился или список шагов пуст.',
        en: 'Applies workbook steps as one undoable edit. Returns `false` when a step fails or the list is empty.',
      },
      mergeCells: {
        ru: 'Объединяет каждый выделенный диапазон в одну ячейку, как пункт меню «Объединить ячейки». Возвращает `false`, если объединять нечего или лист отказал.',
        en: 'Merges each selected range into one cell, as "Merge cells" of the cell menu does. Returns `false` when there is nothing to merge or the sheet refused.',
      },
      unmergeCells: {
        ru: 'Отменяет объединения, которые пересекает выделение. Возвращает `false`, если таких объединений нет.',
        en: 'Takes apart the merges that the selection meets. Returns `false` when there are none.',
      },
      openRules: {
        ru: 'Открывает поповер правил условного форматирования у активной ячейки.',
        en: 'Opens the conditional formatting rules popover at the active cell.',
      },
      openCellFormat: {
        ru: 'Открывает поповер «Формат ячеек» у активной ячейки. В книге только для чтения ничего не делает.',
        en: 'Opens the "Format cells" popover at the active cell. Does nothing in a read-only book.',
      },
      formatCells: {
        ru: 'Меняет у выделения начертание, цвет, заливку, выравнивание или формат числа одним отменяемым шагом. Принимает `StyleChange`. Возвращает `false` в книге только для чтения или если у выделения уже такой вид.',
        en: 'Changes the font style, color, fill, alignment or number format of the selection as one undoable step. Takes a `StyleChange`. Returns `false` in a read-only book or when the selection already looks so.',
      },
      save: {
        ru: 'Сохраняет книгу в XLSX. Возвращает `true`, если файл записан.',
        en: 'Saves the book as XLSX. Returns `true` when the file is written.',
      },
      open: {
        ru: 'Открывает переданный файл XLSX. Возвращает `true`, если файл прочитан.',
        en: 'Opens the given XLSX file. Returns `true` when the file is read.',
      },
    },
    keyboard: [
      {
        keys: 'F2',
        description: {
          ru: 'Начинает правку активной ячейки.',
          en: 'Starts editing the active cell.',
        },
      },
      {
        keys: 'Enter / Tab',
        description: {
          ru: 'Сохраняет правку и переходит вниз или вправо.',
          en: 'Commits the edit and moves down or right.',
        },
      },
      {
        keys: 'Escape',
        description: {
          ru: 'Отменяет правку ячейки.',
          en: 'Cancels the cell edit.',
        },
      },
      {
        keys: 'Alt+Enter',
        description: {
          ru: 'В строке формул переносит текст на новую строку.',
          en: 'Breaks the line in the formula bar.',
        },
      },
      {
        keys: 'F4',
        description: {
          ru: 'В формуле перебирает знаки `$` у ссылки.',
          en: 'In a formula cycles the `$` signs of a reference.',
        },
      },
      {
        keys: 'Ctrl+Z / Ctrl+Y',
        description: {
          ru: 'Отменяет и возвращает правку.',
          en: 'Undoes and redoes an edit.',
        },
      },
      {
        keys: 'Ctrl+C / Ctrl+X / Ctrl+V',
        description: {
          ru: 'Копирует, вырезает и вставляет диапазон со сдвигом ссылок в формулах.',
          en: 'Copies, cuts and pastes a range, shifting the references in formulas.',
        },
      },
      {
        keys: 'Ctrl+D / Ctrl+R',
        description: {
          ru: 'Заполняет выделение вниз или вправо из первой строки или колонки.',
          en: 'Fills the selection down or right from its first row or column.',
        },
      },
      {
        keys: 'Ctrl+B / Ctrl+I / Ctrl+U / Ctrl+5',
        description: {
          ru: 'Включает и выключает у выделения полужирный, курсив, подчёркивание и зачёркивание. Состояние берётся у активной ячейки.',
          en: 'Turns bold, italic, underline and strikethrough on and off for the selection. The state follows the active cell.',
        },
      },
      {
        keys: 'Ctrl+1',
        description: {
          ru: 'Открывает поповер «Формат ячеек».',
          en: 'Opens the "Format cells" popover.',
        },
      },
      {
        keys: 'Delete',
        description: {
          ru: 'Очищает выделенные ячейки.',
          en: 'Clears the selected cells.',
        },
      },
      {
        keys: 'Shift+F10 / ContextMenu',
        description: {
          ru: 'Открывает меню ячейки или выбранного рисунка.',
          en: 'Opens the menu of the cell or of the selected picture.',
        },
      },
      {
        keys: 'Alt+F10',
        description: {
          ru: 'Выбирает первый рисунок листа; `Tab` переходит к следующему, `Escape` возвращает к ячейкам.',
          en: 'Selects the first picture of the sheet; `Tab` moves to the next one, `Escape` returns to the cells.',
        },
      },
      {
        keys: 'Ctrl+S / Ctrl+O',
        description: {
          ru: 'С `fileBar` сохраняет книгу и открывает файл.',
          en: 'With `fileBar` saves the book and opens a file.',
        },
      },
    ],
  },
};

export default docs;
