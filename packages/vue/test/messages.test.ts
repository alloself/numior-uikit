import { describe, expect, it } from 'vite-plus/test';
import type { NuiMessageCatalog } from '@numior/primitives';
import type { NuiVueMessages } from '../src';
import { avatarMessages } from '../src/avatar/avatar.messages';
import { bannerMessages } from '../src/banner/banner.messages';
import { breadcrumbsMessages } from '../src/breadcrumbs/breadcrumbs.messages';
import { calendarMessages } from '../src/calendar/calendar.messages';
import { chipMessages } from '../src/chip/chip.messages';
import { codeMessages } from '../src/code/code.messages';
import { comboboxMessages } from '../src/combobox/combobox.messages';
import { commandMessages } from '../src/command/command.messages';
import { datePickerMessages } from '../src/date-picker/date-picker.messages';
import { dialogMessages } from '../src/dialog/dialog.messages';
import { listMessages } from '../src/list/list.messages';
import { numberFieldMessages } from '../src/number-field/number-field.messages';
import { paginationMessages } from '../src/pagination/pagination.messages';
import { selectMessages } from '../src/select/select.messages';
import { sidebarMessages } from '../src/sidebar/sidebar.messages';
import { skipLinkMessages } from '../src/skip-link/skip-link.messages';
import { splitterMessages } from '../src/splitter/splitter.messages';
import { stepperMessages } from '../src/stepper/stepper.messages';
import { timeFieldMessages } from '../src/time-field/time-field.messages';
import { tocMessages } from '../src/toc/toc.messages';
import { toastMessages } from '../src/toast/toast.messages';
import { uploadMessages } from '../src/upload/upload.messages';

const catalogs: { readonly [N in keyof NuiVueMessages]: NuiMessageCatalog<NuiVueMessages[N]> } = {
  avatar: avatarMessages,
  banner: bannerMessages,
  breadcrumbs: breadcrumbsMessages,
  calendar: calendarMessages,
  chip: chipMessages,
  code: codeMessages,
  combobox: comboboxMessages,
  command: commandMessages,
  datePicker: datePickerMessages,
  dialog: dialogMessages,
  list: listMessages,
  numberField: numberFieldMessages,
  pagination: paginationMessages,
  select: selectMessages,
  sidebar: sidebarMessages,
  skipLink: skipLinkMessages,
  splitter: splitterMessages,
  stepper: stepperMessages,
  timeField: timeFieldMessages,
  toc: tocMessages,
  toast: toastMessages,
  upload: uploadMessages,
};

const untranslated = (): string[] =>
  Object.values(catalogs).flatMap((catalog) =>
    Object.entries(catalog.en).flatMap(([key, english]) => {
      const russian: unknown = Reflect.get(catalog.ru, key);
      const path = `${catalog.namespace}.${key}`;

      if (typeof russian !== typeof english) {
        return [`${path}: ${typeof english} in English, ${typeof russian} in Russian`];
      }

      return typeof english === 'string' && (english === '' || russian === english) ? [path] : [];
    }),
  );

describe('built-in texts of @numior/vue', () => {
  it('registers one catalog per namespace under its own name', () => {
    expect(Object.values(catalogs).map((catalog) => catalog.namespace)).toEqual(
      Object.keys(catalogs),
    );
  });

  it('translates every English text into Russian with the same shape', () => {
    expect(untranslated()).toEqual([]);
  });
});
