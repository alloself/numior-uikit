import { plural, type NuiMessageCatalog } from '@numior/primitives';
import type { XlsxLimitationCode, XlsxRejection } from '../xlsx/read/read.types';
import type { XlsxLoss } from '../xlsx/write/write.types';

export interface NuiSpreadsheetMessages {
  readonly formulaError: (params: { readonly position: number }) => string;
  readonly formulaArguments: (params: { readonly name: string }) => string;
  readonly formulaReference: (params: {
    readonly name: string;
    readonly argument: number;
  }) => string;
  readonly formulaLongText: string;
  readonly formulaBigNumber: string;
  readonly formulaSmallNumber: string;
  readonly formulaTooLong: string;
  readonly formulaNesting: string;
  readonly formulaDepth: string;
  readonly formulaLocalName: (params: {
    readonly name: string;
    readonly argument: number;
  }) => string;
  readonly nameBox: string;
  readonly formulaBar: string;
  readonly expandFormula: string;
  readonly unknownName: (params: { readonly name: string }) => string;
  readonly functions: string;
  readonly arguments: string;
  readonly sheets: string;
  readonly sheetMenu: string;
  readonly addSheet: string;
  readonly insertSheet: string;
  readonly renameSheet: string;
  readonly deleteSheet: string;
  readonly sheetName: string;
  readonly newSheet: (params: { readonly index: number }) => string;
  readonly sheetNameInvalid: string;
  readonly sheetNameTaken: string;
  readonly sheetRefused: string;
  readonly insertRowsAbove: (params: { readonly count: number }) => string;
  readonly insertRowsBelow: (params: { readonly count: number }) => string;
  readonly insertColsBefore: (params: { readonly count: number }) => string;
  readonly insertColsAfter: (params: { readonly count: number }) => string;
  readonly deleteRows: (params: { readonly count: number }) => string;
  readonly deleteCols: (params: { readonly count: number }) => string;
  readonly sheetFull: string;
  readonly linesCrossPivot: string;
  readonly linesRefused: string;
  readonly fillMerged: string;
  readonly mergeCells: string;
  readonly unmergeCells: string;
  readonly cellsMerged: string;
  readonly cellsMergedFirst: string;
  readonly cellsUnmerged: string;
  readonly mergeBlocked: string;
  readonly cellGone: string;
  readonly linesTooMany: (params: { readonly limit: number }) => string;
  readonly widthsFitted: string;
  readonly widthsReset: string;
  readonly widthsFittedPartly: string;
  readonly fitRowHeight: string;
  readonly heightsFitted: string;
  readonly heightsReset: string;
  readonly heightsFittedPartly: string;
  readonly pivotCells: string;
  readonly actionRefused: string;
  readonly recalculating: (params: { readonly share: string }) => string;
  readonly recalcStopped: string;
  readonly recalcDone: string;
  readonly stopRecalc: string;
  readonly resumeRecalc: string;
  readonly reportPartial: string;
  readonly reportStale: (params: { readonly count: number }) => string;
  readonly reportRecalc: string;
  readonly reportLimits: (params: { readonly count: number }) => string;
  readonly reportFileValues: string;
  readonly reportCount: (params: { readonly count: number }) => string;
  readonly reportSheets: (params: { readonly sheets: readonly string[] }) => string;
  readonly fileRefusedTitle: string;
  readonly fileGotIt: string;
  readonly limitation: (params: { readonly code: XlsxLimitationCode }) => string;
  readonly fileOpen: string;
  readonly fileSave: string;
  readonly fileCancel: string;
  readonly fileEdited: string;
  readonly fileDefaultName: string;
  readonly fileReading: string;
  readonly fileSaved: (params: { readonly name: string }) => string;
  readonly fileOpened: (params: { readonly name: string }) => string;
  readonly fileRejected: (params: { readonly reason: XlsxRejection }) => string;
  readonly fileSaveFailed: string;
  readonly fileOpenFailed: string;
  readonly fileLossTitle: string;
  readonly fileLossDescription: string;
  readonly fileLossConfirm: string;
  readonly fileLoss: (loss: XlsxLoss) => string;
  readonly fileDiscardTitle: string;
  readonly fileDiscardDescription: string;
  readonly fileDiscardConfirm: string;
  readonly chart: string;
  readonly picture: string;
  readonly chartSeries: (params: { readonly index: number }) => string;
  readonly foreignDrawing: (params: { readonly label: string }) => string;
  readonly drawingSelected: (params: { readonly label: string }) => string;
  readonly drawingRemoved: (params: { readonly label: string }) => string;
  readonly insertChart: string;
  readonly insertPicture: string;
  readonly chartSettings: string;
  readonly drawingMenu: string;
  readonly cutDrawing: string;
  readonly copyDrawing: string;
  readonly drawingToFront: string;
  readonly drawingToBack: string;
  readonly removeDrawing: string;
  readonly drawingCopied: (params: { readonly label: string }) => string;
  readonly drawingCut: (params: { readonly label: string }) => string;
  readonly drawingCopyFailed: string;
  readonly drawingNotCopied: (params: { readonly label: string }) => string;
  readonly copiedChartGone: string;
  readonly drawingInFront: (params: { readonly label: string }) => string;
  readonly drawingAtBack: (params: { readonly label: string }) => string;
  readonly chartSettingsClose: string;
  readonly chartKind: string;
  readonly chartTitleField: string;
  readonly chartLegend: string;
  readonly chartStacking: string;
  readonly chartStackingNone: string;
  readonly chartStackingStacked: string;
  readonly chartStackingPercent: string;
  readonly chartConnectGaps: string;
  readonly pictureRefused: string;
  readonly pictureName: (params: { index: number }) => string;
  readonly chartColumn: string;
  readonly chartBar: string;
  readonly chartLine: string;
  readonly chartArea: string;
  readonly chartPie: string;
  readonly chartDoughnut: string;
  readonly chartScatter: string;
  readonly chartCombo: string;
  readonly chartBubble: string;
  readonly chartRadar: string;
  readonly chartStock: string;
  readonly chartNoData: string;
  readonly chartNeedsPair: string;
  readonly chartNeedsPrices: string;
  readonly chartRoleX: string;
  readonly chartRoleY: string;
  readonly chartRoleSize: string;
  readonly chartRoleOpen: string;
  readonly chartRoleHigh: string;
  readonly chartRoleLow: string;
  readonly chartRoleClose: string;
  readonly chartRoleVolume: string;
  readonly chartRoleNone: string;
  readonly chartDataColumn: (params: { readonly name: string }) => string;
  readonly chartDataRow: (params: { readonly name: string }) => string;
  readonly chartLookColumn: string;
  readonly chartLookLine: string;
  readonly chartLookArea: string;
  readonly chartSecondScale: (params: { readonly look: string }) => string;
  readonly chartName: (params: { readonly index: number }) => string;
}

const EN_REJECTIONS: Readonly<Record<XlsxRejection, string>> = {
  'not-xlsx': 'This file is not an XLSX book',
  encrypted: 'This book is password-protected and cannot be opened',
  binary: 'XLSB books cannot be opened, save the book as XLSX',
  damaged: 'This file is damaged and cannot be opened',
};

const RU_REJECTIONS: Readonly<Record<XlsxRejection, string>> = {
  'not-xlsx': 'Этот файл не является книгой XLSX',
  encrypted: 'Книга защищена паролем, её нельзя открыть',
  binary: 'Книги XLSB не открываются, сохраните книгу как XLSX',
  damaged: 'Файл повреждён, его нельзя открыть',
};

const EN_LOSSES: Readonly<Record<XlsxLoss['reason'], (sheet: string) => string>> = {
  'moved-lines': (sheet) =>
    `${sheet}: rows or columns moved, so unsupported items tied to cells are dropped`,
  'renamed-sheet': (sheet) =>
    `${sheet}: the sheet was renamed, so unsupported items that refer to it are dropped`,
  'pivot-source': (sheet) => `${sheet}: the source of a pivot table is gone, so it becomes values`,
  'long-text': (sheet) =>
    `${sheet}: a cell of the file holds 32,767 characters, longer texts are cut in the file`,
  'refused-formula': (sheet) =>
    `${sheet}: Excel does not take some formulas of the sheet, the file keeps their values`,
  'refused-rule': (sheet) =>
    `${sheet}: Excel does not take some conditional formatting rules, they are dropped`,
  'unread-formula': (sheet) =>
    `${sheet}: some formulas of the file could not be read, the file keeps their values`,
  'unread-name': (name) =>
    `${name}: the formula of this name could not be read, so the name is dropped`,
  'data-table': (sheet) =>
    `${sheet}: a what-if data table was edited or moved, so it becomes values`,
  'refused-pivot': (sheet) => `${sheet}: a pivot table with unsupported features becomes values`,
  'book-extensions': () => 'Slicers, timelines and the data model of the file are dropped',
};

const lossSubject = (sheet: string, name: string | undefined): string =>
  [sheet, name].filter(Boolean).join('!');

const RU_LOSSES: Readonly<Record<XlsxLoss['reason'], (sheet: string) => string>> = {
  'moved-lines': (sheet) =>
    `${sheet}: строки или колонки сдвинуты, неподдержанные элементы у ячеек будут удалены`,
  'renamed-sheet': (sheet) =>
    `${sheet}: лист переименован, неподдержанные элементы со ссылкой на него будут удалены`,
  'pivot-source': (sheet) => `${sheet}: источник сводной таблицы удалён, она станет значениями`,
  'long-text': (sheet) =>
    `${sheet}: ячейка файла вмещает 32 767 символов, более длинный текст в файле будет обрезан`,
  'refused-formula': (sheet) =>
    `${sheet}: Excel не принимает часть формул листа, в файле останутся их значения`,
  'refused-rule': (sheet) =>
    `${sheet}: Excel не принимает часть правил форматирования, в файл они не попадут`,
  'unread-formula': (sheet) =>
    `${sheet}: часть формул файла не прочиталась, в файле останутся их значения`,
  'unread-name': (name) =>
    `${name}: формулу этого имени не удалось прочитать, имя не попадёт в файл`,
  'data-table': (sheet) =>
    `${sheet}: таблица подстановки изменена или сдвинута, она станет значениями`,
  'refused-pivot': (sheet) =>
    `${sheet}: сводная таблица с неподдерживаемыми возможностями станет значениями`,
  'book-extensions': () => 'Срезы, временные шкалы и модель данных файла будут удалены',
};

const EN_COUNT = new Intl.NumberFormat('en');

const RU_COUNT = new Intl.NumberFormat('ru');

const EN_LIMITATIONS: Readonly<Record<XlsxLimitationCode, string>> = {
  'external-links': 'Links to other books show the values saved in the file',
  'external-tables': 'Tables of other books show the values saved in the file',
  'linked-objects': 'DDE and OLE links show the values saved in the file',
  'pivot-tables': 'Pivot tables with unsupported features are shown as values',
  'data-tables': 'What-if data tables show the values saved in the file',
  'formula-syntax': 'Formulas that could not be read are shown as values',
  'formula-kept': 'Formulas in a notation the sheet does not read keep the values saved by Excel',
  'unsupported-functions': 'Unsupported functions keep the values saved by Excel',
  'cell-styles': 'Part of the cell formatting',
  'rich-text': 'Formatting inside cell text',
  'merged-cells': 'Merged cells',
  'conditional-formats': 'Conditional formatting',
  'data-validation': 'Data validation',
  hyperlinks: 'Hyperlinks',
  drawings: 'Pictures and charts',
  comments: 'Comments',
  'sheet-layout': 'Part of the sheet layout',
  'hidden-sheets': 'Hidden sheets',
  protection: 'Sheet protection',
  macros: 'Macros',
  'recalc-on-load': 'The file asked to recalculate formulas on open',
  'strict-format': 'Strict Open XML, the file is saved as a regular XLSX',
  tables: 'Tables that could not be placed',
};

const RU_LIMITATIONS: Readonly<Record<XlsxLimitationCode, string>> = {
  'external-links': 'Ссылки на другие книги показывают значения, сохранённые в файле',
  'external-tables': 'Таблицы других книг показывают значения, сохранённые в файле',
  'linked-objects': 'Связи DDE и OLE показывают значения, сохранённые в файле',
  'pivot-tables': 'Сводные таблицы с неподдерживаемыми возможностями показаны значениями',
  'data-tables': 'Таблицы подстановки показывают значения, сохранённые в файле',
  'formula-syntax': 'Формулы, которые не удалось прочитать, показаны значениями',
  'formula-kept': 'Формулы в записи, которую лист не читает, хранят значения, сохранённые Excel',
  'unsupported-functions': 'Неподдерживаемые функции хранят значения, сохранённые Excel',
  'cell-styles': 'Часть оформления ячеек',
  'rich-text': 'Оформление внутри текста ячеек',
  'merged-cells': 'Объединённые ячейки',
  'conditional-formats': 'Условное форматирование',
  'data-validation': 'Проверка данных',
  hyperlinks: 'Гиперссылки',
  drawings: 'Рисунки и диаграммы',
  comments: 'Примечания',
  'sheet-layout': 'Часть разметки листа',
  'hidden-sheets': 'Скрытые листы',
  protection: 'Защита листов',
  macros: 'Макросы',
  'recalc-on-load': 'Файл просил пересчитать формулы при открытии',
  'strict-format': 'Строгий формат Open XML, файл сохранится как обычный XLSX',
  tables: 'Таблицы, которые не удалось разместить',
};

export const spreadsheetMessages: NuiMessageCatalog<NuiSpreadsheetMessages> = {
  namespace: 'spreadsheet',
  en: {
    formulaError: ({ position }) => `The formula has an error at character ${String(position)}`,
    formulaArguments: ({ name }) => `${name} gets a wrong number of arguments`,
    formulaReference: ({ name, argument }) =>
      `Argument ${String(argument)} of ${name} must be a cell reference`,
    formulaLongText: 'A text in a formula holds up to 255 characters',
    formulaBigNumber: 'A number in a formula must be smaller than 1E+308',
    formulaSmallNumber: 'A number in a formula must be zero or at least 1E-309',
    formulaTooLong: 'A formula holds up to 8,192 characters',
    formulaNesting:
      'A formula holds up to 256 nested brackets, 65 nested functions and 1,024 plus or minus signs in a row',
    formulaDepth: 'A formula holds up to 2,048 operations inside each other',
    formulaLocalName: ({ name, argument }) =>
      `Argument ${String(argument)} of ${name} must be a name not given before in it`,
    nameBox: 'Name box',
    formulaBar: 'Formula bar',
    expandFormula: 'Expand the formula bar',
    unknownName: ({ name }) => `There is no cell or name “${name}”`,
    functions: 'Functions',
    arguments: 'Function arguments',
    sheets: 'Sheets',
    sheetMenu: 'Sheet actions',
    addSheet: 'Add sheet',
    insertSheet: 'Insert sheet',
    renameSheet: 'Rename',
    deleteSheet: 'Delete',
    sheetName: 'Sheet name',
    newSheet: ({ index }) => `Sheet${String(index)}`,
    sheetNameInvalid: 'Use up to 31 characters without : \\ / ? * [ ]',
    sheetNameTaken: 'This name is already taken',
    sheetRefused: 'The book needs at least one sheet',
    insertRowsAbove: ({ count }) =>
      `Insert ${String(count)} ${plural('en', count, { one: 'row', other: 'rows' })} above`,
    insertRowsBelow: ({ count }) =>
      `Insert ${String(count)} ${plural('en', count, { one: 'row', other: 'rows' })} below`,
    insertColsBefore: ({ count }) =>
      `Insert ${String(count)} ${plural('en', count, { one: 'column', other: 'columns' })} left`,
    insertColsAfter: ({ count }) =>
      `Insert ${String(count)} ${plural('en', count, { one: 'column', other: 'columns' })} right`,
    deleteRows: ({ count }) =>
      `Delete ${String(count)} ${plural('en', count, { one: 'row', other: 'rows' })}`,
    deleteCols: ({ count }) =>
      `Delete ${String(count)} ${plural('en', count, { one: 'column', other: 'columns' })}`,
    sheetFull: 'Cannot insert: the last rows or columns of the sheet hold data',
    linesCrossPivot: 'Cannot change rows or columns that run through a pivot table',
    linesRefused: 'These rows or columns cannot be changed',
    fillMerged: 'Cannot fill: the range has merged cells',
    mergeCells: 'Merge cells',
    unmergeCells: 'Unmerge cells',
    cellsMerged: 'Cells merged',
    cellsMergedFirst: 'Cells merged. Only the first value was kept',
    cellsUnmerged: 'Cells unmerged',
    mergeBlocked: 'Cells of a table or a pivot table cannot be merged',
    cellGone: 'Someone else removed or hid this cell. The text you typed was not saved',
    linesTooMany: ({ limit }) =>
      `Too many rows are selected to size them at once. Select up to ${limit.toLocaleString('en-US')} rows or the whole sheet`,
    widthsFitted: 'The column width fits its content',
    widthsReset: 'Column width reset',
    widthsFittedPartly:
      'The width fits the cells on screen and the first ones from the top: there are too many cells to measure them all',
    fitRowHeight: 'Fit row height',
    heightsFitted: 'The row height fits its content',
    heightsReset: 'Row height reset',
    heightsFittedPartly:
      'Some rows kept their height: there are too many cells to measure them all',
    pivotCells: 'Cells of a pivot table cannot be changed',
    actionRefused: 'The action was not applied',
    recalculating: ({ share }) => `Recalculating ${share}`,
    recalcStopped: 'Recalculation stopped',
    recalcDone: 'Recalculation finished',
    stopRecalc: 'Stop',
    resumeRecalc: 'Continue',
    reportPartial: 'Some parts of the book are not fully supported',
    reportStale: ({ count }) =>
      `${EN_COUNT.format(count)} ${plural('en', count, { one: 'formula shows its value', other: 'formulas show their values' })} saved in the file`,
    reportRecalc: 'Recalculate',
    reportLimits: ({ count }) => `Limitations: ${String(count)}`,
    reportFileValues: 'Values from the file',
    reportCount: ({ count }) => EN_COUNT.format(count),
    reportSheets: ({ sheets }) =>
      `${sheets.length === 1 ? 'sheet' : 'sheets'} ${sheets.join(', ')}`,
    fileRefusedTitle: 'The file was not opened',
    fileGotIt: 'Got it',
    limitation: ({ code }) => EN_LIMITATIONS[code],
    fileOpen: 'Open',
    fileSave: 'Save',
    fileCancel: 'Cancel',
    fileEdited: 'Edited',
    fileDefaultName: 'Book',
    fileReading: 'Opening the file',
    fileSaved: ({ name }) => `Saved ${name}`,
    fileOpened: ({ name }) => `Opened ${name}`,
    fileRejected: ({ reason }) => EN_REJECTIONS[reason],
    fileSaveFailed: 'The book could not be saved',
    fileOpenFailed: 'The file could not be opened',
    fileLossTitle: 'Save with losses?',
    fileLossDescription: 'Some parts of the original file cannot be kept.',
    fileLossConfirm: 'Save anyway',
    fileLoss: ({ sheet, reason, name }) => EN_LOSSES[reason](lossSubject(sheet, name)),
    fileDiscardTitle: 'Discard unsaved edits?',
    fileDiscardDescription: 'Opening another file replaces this book and its unsaved edits.',
    fileDiscardConfirm: 'Open the file',
    chart: 'Chart',
    picture: 'Picture',
    chartSeries: ({ index }) => `Series ${String(index)}`,
    foreignDrawing: ({ label }) => `This object is not supported yet: ${label}`,
    drawingSelected: ({ label }) =>
      `${label} selected. Arrows move it, Delete removes it, Tab goes to the next object, Escape returns to the cells`,
    drawingRemoved: ({ label }) => `${label} removed`,
    insertChart: 'Insert chart',
    insertPicture: 'Insert picture…',
    chartSettings: 'Chart settings',
    drawingMenu: 'Object actions',
    cutDrawing: 'Cut',
    copyDrawing: 'Copy',
    drawingToFront: 'Bring to front',
    drawingToBack: 'Send to back',
    removeDrawing: 'Delete',
    drawingCopied: ({ label }) => `${label} copied`,
    drawingCut: ({ label }) => `${label} will move when you paste it. Escape keeps it here`,
    drawingCopyFailed: 'The browser did not allow copying to the clipboard',
    drawingNotCopied: ({ label }) =>
      `The sheet cannot draw this object, so it cannot copy it: ${label}`,
    copiedChartGone: 'The chart you copied is no longer in the book',
    drawingInFront: ({ label }) => `${label} is in front of the other objects`,
    drawingAtBack: ({ label }) => `${label} is behind the other objects`,
    chartSettingsClose: 'Close chart settings',
    chartKind: 'Chart type',
    chartTitleField: 'Title',
    chartLegend: 'Legend',
    chartStacking: 'Stacking',
    chartStackingNone: 'None',
    chartStackingStacked: 'Stacked',
    chartStackingPercent: 'Stacked to 100%',
    chartConnectGaps: 'Connect gaps in the data',
    pictureRefused: 'This file cannot be inserted as a picture: use PNG, JPEG, GIF or BMP',
    pictureName: ({ index }) => `Picture ${String(index)}`,
    chartColumn: 'Column',
    chartBar: 'Bar',
    chartLine: 'Line',
    chartArea: 'Area',
    chartPie: 'Pie',
    chartDoughnut: 'Doughnut',
    chartScatter: 'Scatter',
    chartCombo: 'Column and line',
    chartBubble: 'Bubble',
    chartRadar: 'Radar',
    chartStock: 'Stock',
    chartNoData: 'Select cells with numbers to build a chart',
    chartNeedsPair: 'Select at least two columns of numbers for this chart',
    chartNeedsPrices: 'Select columns with the high, low and closing prices',
    chartRoleX: 'X values',
    chartRoleY: 'Y values',
    chartRoleSize: 'Bubble size',
    chartRoleOpen: 'Opening price',
    chartRoleHigh: 'High',
    chartRoleLow: 'Low',
    chartRoleClose: 'Closing price',
    chartRoleVolume: 'Volume',
    chartRoleNone: 'None',
    chartDataColumn: ({ name }) => `Column ${name}`,
    chartDataRow: ({ name }) => `Row ${name}`,
    chartLookColumn: 'Columns',
    chartLookLine: 'Line',
    chartLookArea: 'Area',
    chartSecondScale: ({ look }) => `${look}, second scale`,
    chartName: ({ index }) => `Chart ${String(index)}`,
  },
  ru: {
    formulaError: ({ position }) => `Ошибка в формуле: символ ${String(position)}`,
    formulaArguments: ({ name }) => `У функции ${name} неверное число аргументов`,
    formulaReference: ({ name, argument }) =>
      `Аргумент ${String(argument)} функции ${name} должен быть ссылкой на ячейки`,
    formulaLongText: 'Текст в формуле вмещает до 255 знаков',
    formulaBigNumber: 'Число в формуле должно быть меньше 1E+308',
    formulaSmallNumber: 'Число в формуле должно быть нулём или не меньше 1E-309',
    formulaTooLong: 'Формула вмещает до 8 192 знаков',
    formulaNesting:
      'Формула вмещает до 256 вложенных скобок, 65 вложенных функций и 1 024 знаков «+» и «−» подряд',
    formulaDepth: 'Формула вмещает до 2 048 действий друг в друге',
    formulaLocalName: ({ name, argument }) =>
      `Аргумент ${String(argument)} функции ${name} должен быть именем, которого в ней ещё не было`,
    nameBox: 'Поле имени',
    formulaBar: 'Строка формул',
    expandFormula: 'Развернуть строку формул',
    unknownName: ({ name }) => `Нет ячейки или имени «${name}»`,
    functions: 'Функции',
    arguments: 'Аргументы функции',
    sheets: 'Листы',
    sheetMenu: 'Действия с листом',
    addSheet: 'Добавить лист',
    insertSheet: 'Вставить лист',
    renameSheet: 'Переименовать',
    deleteSheet: 'Удалить',
    sheetName: 'Имя листа',
    newSheet: ({ index }) => `Лист${String(index)}`,
    sheetNameInvalid: 'До 31 символа, без : \\ / ? * [ ]',
    sheetNameTaken: 'Это имя уже занято',
    sheetRefused: 'В книге должен остаться хотя бы один лист',
    insertRowsAbove: ({ count }) =>
      `Вставить ${String(count)} ${plural('ru', count, { one: 'строку', few: 'строки', many: 'строк', other: 'строки' })} выше`,
    insertRowsBelow: ({ count }) =>
      `Вставить ${String(count)} ${plural('ru', count, { one: 'строку', few: 'строки', many: 'строк', other: 'строки' })} ниже`,
    insertColsBefore: ({ count }) =>
      `Вставить ${String(count)} ${plural('ru', count, { one: 'столбец', few: 'столбца', many: 'столбцов', other: 'столбца' })} слева`,
    insertColsAfter: ({ count }) =>
      `Вставить ${String(count)} ${plural('ru', count, { one: 'столбец', few: 'столбца', many: 'столбцов', other: 'столбца' })} справа`,
    deleteRows: ({ count }) =>
      `Удалить ${String(count)} ${plural('ru', count, { one: 'строку', few: 'строки', many: 'строк', other: 'строки' })}`,
    deleteCols: ({ count }) =>
      `Удалить ${String(count)} ${plural('ru', count, { one: 'столбец', few: 'столбца', many: 'столбцов', other: 'столбца' })}`,
    sheetFull: 'Нельзя вставить: в последних строках или столбцах листа есть данные',
    linesCrossPivot: 'Нельзя изменить строки или столбцы, которые проходят через сводную таблицу',
    linesRefused: 'Эти строки или столбцы изменить нельзя',
    fillMerged: 'Нельзя заполнить: в диапазоне есть объединённые ячейки',
    mergeCells: 'Объединить ячейки',
    unmergeCells: 'Разъединить ячейки',
    cellsMerged: 'Ячейки объединены',
    cellsMergedFirst: 'Ячейки объединены. Осталось только первое значение',
    cellsUnmerged: 'Ячейки разъединены',
    mergeBlocked: 'Ячейки таблицы и сводной таблицы объединить нельзя',
    cellGone: 'Ячейку удалил или скрыл другой участник. Набранный текст не сохранён',
    linesTooMany: ({ limit }) =>
      `Выделено слишком много строк, чтобы изменить их размер за раз. Выделите до ${limit.toLocaleString('ru-RU')} строк или весь лист`,
    widthsFitted: 'Ширина колонки подобрана по содержимому',
    widthsReset: 'Ширина колонки сброшена',
    widthsFittedPartly:
      'Ширина подобрана по ячейкам на экране и первым сверху: ячеек слишком много, чтобы измерить все',
    fitRowHeight: 'Подобрать высоту строк',
    heightsFitted: 'Высота строк подобрана по содержимому',
    heightsReset: 'Высота строк сброшена',
    heightsFittedPartly: 'У части строк высота прежняя: ячеек слишком много, чтобы измерить все',
    pivotCells: 'Ячейки сводной таблицы изменить нельзя',
    actionRefused: 'Действие не выполнено',
    recalculating: ({ share }) => `Пересчёт ${share}`,
    recalcStopped: 'Пересчёт остановлен',
    recalcDone: 'Пересчёт завершён',
    stopRecalc: 'Остановить',
    resumeRecalc: 'Продолжить',
    reportPartial: 'Часть книги поддерживается не полностью',
    reportStale: ({ count }) =>
      `${RU_COUNT.format(count)} ${plural('ru', count, { one: 'формула показывает значение, сохранённое', few: 'формулы показывают значения, сохранённые', many: 'формул показывают значения, сохранённые', other: 'формулы показывают значения, сохранённые' })} в файле`,
    reportRecalc: 'Пересчитать',
    reportLimits: ({ count }) => `Ограничения: ${String(count)}`,
    reportFileValues: 'Значения из файла',
    reportCount: ({ count }) => RU_COUNT.format(count),
    reportSheets: ({ sheets }) => `${sheets.length === 1 ? 'лист' : 'листы'} ${sheets.join(', ')}`,
    fileRefusedTitle: 'Файл не открыт',
    fileGotIt: 'Понятно',
    limitation: ({ code }) => RU_LIMITATIONS[code],
    fileOpen: 'Открыть',
    fileSave: 'Сохранить',
    fileCancel: 'Отмена',
    fileEdited: 'Изменено',
    fileDefaultName: 'Книга',
    fileReading: 'Файл открывается',
    fileSaved: ({ name }) => `Файл ${name} сохранён`,
    fileOpened: ({ name }) => `Файл ${name} открыт`,
    fileRejected: ({ reason }) => RU_REJECTIONS[reason],
    fileSaveFailed: 'Книгу не удалось сохранить',
    fileOpenFailed: 'Файл не удалось открыть',
    fileLossTitle: 'Сохранить с потерями?',
    fileLossDescription: 'Часть исходного файла не сохранится.',
    fileLossConfirm: 'Всё равно сохранить',
    fileLoss: ({ sheet, reason, name }) => RU_LOSSES[reason](lossSubject(sheet, name)),
    fileDiscardTitle: 'Отменить несохранённые правки?',
    fileDiscardDescription: 'Другой файл заменит эту книгу вместе с несохранёнными правками.',
    fileDiscardConfirm: 'Открыть файл',
    chart: 'Диаграмма',
    picture: 'Рисунок',
    chartSeries: ({ index }) => `Ряд ${String(index)}`,
    foreignDrawing: ({ label }) => `Этот объект пока не поддерживается: ${label}`,
    drawingSelected: ({ label }) =>
      `Выбран объект: ${label}. Стрелки двигают, Delete удаляет, Tab — следующий объект, Escape — назад к ячейкам`,
    drawingRemoved: ({ label }) => `Объект удалён: ${label}`,
    insertChart: 'Вставить диаграмму',
    insertPicture: 'Вставить картинку…',
    chartSettings: 'Настройки диаграммы',
    drawingMenu: 'Действия с объектом',
    cutDrawing: 'Вырезать',
    copyDrawing: 'Копировать',
    drawingToFront: 'На передний план',
    drawingToBack: 'На задний план',
    removeDrawing: 'Удалить',
    drawingCopied: ({ label }) => `Объект скопирован: ${label}`,
    drawingCut: ({ label }) =>
      `Объект переедет, когда вы его вставите: ${label}. Escape оставит его на месте`,
    drawingCopyFailed: 'Браузер не разрешил копирование в буфер обмена',
    drawingNotCopied: ({ label }) =>
      `Лист не умеет рисовать этот объект и не может его скопировать: ${label}`,
    copiedChartGone: 'Диаграммы, которую вы копировали, в книге больше нет',
    drawingInFront: ({ label }) => `Объект впереди остальных: ${label}`,
    drawingAtBack: ({ label }) => `Объект позади остальных: ${label}`,
    chartSettingsClose: 'Закрыть настройки диаграммы',
    chartKind: 'Тип диаграммы',
    chartTitleField: 'Заголовок',
    chartLegend: 'Легенда',
    chartStacking: 'Накопление',
    chartStackingNone: 'Нет',
    chartStackingStacked: 'С накоплением',
    chartStackingPercent: 'С накоплением до 100%',
    chartConnectGaps: 'Соединять пропуски в данных',
    pictureRefused: 'Этот файл нельзя вставить как картинку: подойдут PNG, JPEG, GIF и BMP',
    pictureName: ({ index }) => `Рисунок ${String(index)}`,
    chartColumn: 'Гистограмма',
    chartBar: 'Линейчатая',
    chartLine: 'График',
    chartArea: 'С областями',
    chartPie: 'Круговая',
    chartDoughnut: 'Кольцевая',
    chartScatter: 'Точечная',
    chartCombo: 'Гистограмма с линией',
    chartBubble: 'Пузырьковая',
    chartRadar: 'Лепестковая',
    chartStock: 'Биржевая',
    chartNoData: 'Выделите ячейки с числами, чтобы построить диаграмму',
    chartNeedsPair: 'Для этой диаграммы выделите хотя бы два столбца с числами',
    chartNeedsPrices: 'Выделите столбцы с ценами: максимум, минимум и закрытие',
    chartRoleX: 'Значения X',
    chartRoleY: 'Значения Y',
    chartRoleSize: 'Размер пузырька',
    chartRoleOpen: 'Цена открытия',
    chartRoleHigh: 'Максимум',
    chartRoleLow: 'Минимум',
    chartRoleClose: 'Цена закрытия',
    chartRoleVolume: 'Объём',
    chartRoleNone: 'Нет',
    chartDataColumn: ({ name }) => `Столбец ${name}`,
    chartDataRow: ({ name }) => `Строка ${name}`,
    chartLookColumn: 'Столбцы',
    chartLookLine: 'Линия',
    chartLookArea: 'Область',
    chartSecondScale: ({ look }) => `${look}, вторая шкала`,
    chartName: ({ index }) => `Диаграмма ${String(index)}`,
  },
};
