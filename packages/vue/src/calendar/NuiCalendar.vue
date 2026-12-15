<template>
  <div
    :id="baseId"
    ref="root"
    class="nui-calendar"
    :class="[
      `nui-calendar--size-${size}`,
      `nui-calendar--mode-${mode}`,
      `nui-calendar--view-${calendarView.view.value}`,
      {
        'nui-calendar--week-numbers': weekNumbers,
        'nui-calendar--multi': calendarView.visibleMonths.value.length > 1,
        'nui-calendar--picking': selection.picking.value,
        'nui-calendar--presets': presetList.length > 0,
        'nui-calendar--disabled': disabled,
      },
    ]"
    :inert="disabled || undefined"
    @pointerup="onPointerup"
    @pointercancel="onPointercancel"
    @pointerleave="selection.hovered.value = undefined"
  >
    <aside v-if="presetList.length > 0" class="nui-calendar__presets">
      <NuiButton
        v-for="preset in presetList"
        :key="preset.label"
        variant="ghost"
        tone="neutral"
        size="sm"
        class="nui-calendar__preset"
        :aria-pressed="selection.isPresetActive(preset)"
        @click="applyPreset(preset)"
      >
        {{ preset.label }}
      </NuiButton>
    </aside>
    <div class="nui-calendar__months">
      <NuiCalendarMonth
        v-for="(key, index) in calendarView.visibleMonths.value"
        :key="index"
        :month="key"
        :first="index === 0"
        :last="index === calendarView.visibleMonths.value.length - 1"
      />
    </div>
    <div v-if="showToday || $slots.actions" class="nui-calendar__footer">
      <NuiButton
        v-if="showToday && todayDate"
        variant="ghost"
        tone="neutral"
        size="sm"
        class="nui-calendar__today"
        @click="goToday"
      >
        {{ todayText }}
      </NuiButton>
      <div v-if="$slots.actions" class="nui-calendar__actions"><slot name="actions" /></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue';
import {
  addMonthKeys,
  clampIsoDate,
  compareIsoDates,
  daysInMonth,
  formatIsoDate,
  isWithin,
  localToday,
  monthKeyOf,
  useControlId,
  useDirection,
  useLocale,
  useMessages,
  utcToday,
  weekStartOf,
} from '@numior/primitives';
import NuiButton from '../button/NuiButton.vue';
import NuiCalendarMonth from './NuiCalendarMonth.vue';
import { provideCalendar, type RequestOptions } from './calendar-context';
import { calendarMessages } from './calendar.messages';
import {
  FocusRequest,
  NuiCalendarMode,
  NuiCalendarView,
  type NuiCalendarProps,
  type NuiCalendarValue,
  type NuiDatePreset,
} from './calendar.types';
import { dayStateOf, sameCalendarValue, selectedDatesOf } from './day-state';
import { useCalendarSelection } from './use-calendar-selection';
import { useCalendarView } from './use-calendar-view';
import { NuiSize } from '../shared/scale.types';

defineSlots<{ actions(): unknown }>();

const {
  id,
  mode = NuiCalendarMode.Single,
  locale: localeProp,
  weekStart: weekStartProp,
  min,
  max,
  isDateDisabled,
  months = 1,
  weekNumbers = false,
  fixedWeeks = true,
  showOutsideDays = true,
  showToday = true,
  today,
  presets,
  size = NuiSize.Md,
  disabled = false,
  previousLabel,
  nextLabel,
  monthLabel,
  yearLabel,
  todayLabel,
  weekLabel,
} = defineProps<NuiCalendarProps>();

const model = defineModel<NuiCalendarValue>({ default: null });
const monthModel = defineModel<string | undefined>('month');

const baseId = useControlId(() => id);
const root = useTemplateRef<HTMLElement>('root');
const locale = useLocale(() => localeProp);
const messages = useMessages(calendarMessages, locale);

const todayText = computed(() => todayLabel ?? messages.value.today);
const weekStart = computed(() => weekStartProp ?? weekStartOf(locale.value));
const mounted = ref(false);
const todayDate = computed(() => today ?? (mounted.value ? localToday() : undefined));
const presetList = computed(() => (mode === NuiCalendarMode.Range ? (presets ?? []) : []));

const initialDate = (): string =>
  clampIsoDate(selectedDatesOf(model.value)[0] ?? today ?? utcToday(), min, max);

const calendarView = useCalendarView({
  month: monthModel,
  initial: monthKeyOf(initialDate()),
  months: () => months,
});

const arrows = computed(() => {
  switch (calendarView.view.value) {
    case NuiCalendarView.Years:
      return { previous: messages.value.previousYears, next: messages.value.nextYears };
    case NuiCalendarView.Months:
      return { previous: messages.value.previousYear, next: messages.value.nextYear };
    default:
      return {
        previous: previousLabel ?? messages.value.previous,
        next: nextLabel ?? messages.value.next,
      };
  }
});

const selection = useCalendarSelection({
  model,
  mode: () => mode,
  today: () => todayDate.value,
});

const focused = ref(initialDate());
const focusRequests = ref(0);
let focusIntent: Exclude<FocusRequest, typeof FocusRequest.None> | undefined;
const picks: { last: NuiCalendarValue } = { last: model.value };

const isDisabled = (date: string): boolean =>
  !isWithin(date, min, max) || (isDateDisabled?.(date) ?? false);

const { isRtl } = useDirection(root);

const reveal = (key: string): void => {
  const { visibleMonths, month, setMonth } = calendarView;

  if (visibleMonths.value.includes(key)) {
    return;
  }

  const before = compareIsoDates(`${key}-01`, `${month.value}-01`) < 0;

  setMonth(before ? key : addMonthKeys(key, 1 - visibleMonths.value.length));
};

const request = (date: string, options: RequestOptions = {}): void => {
  const target = clampIsoDate(date, min, max);

  reveal(monthKeyOf(target));
  focused.value = target;

  const focus = options.focus ?? FocusRequest.Follow;

  focusIntent = focus === FocusRequest.None ? undefined : focus;

  if (focusIntent === undefined) {
    return;
  }

  focusRequests.value += 1;
};

const holdsFocus = (): boolean => {
  const active = document.activeElement;

  return active === null || active === document.body || root.value?.contains(active) === true;
};

const settle = (): void => {
  if (focusIntent === undefined || calendarView.view.value !== NuiCalendarView.Days) {
    return;
  }

  if (focusIntent === FocusRequest.Follow && !holdsFocus()) {
    focusIntent = undefined;

    return;
  }

  const button = root.value?.querySelector(`time[datetime="${focused.value}"]`)?.closest('button');

  if (!(button instanceof HTMLButtonElement)) {
    return;
  }

  focusIntent = undefined;
  button.focus({ preventScroll: true });
};

const remember = (value: NuiCalendarValue | undefined): void => {
  if (value === undefined) {
    return;
  }

  picks.last = value;
};

const pick = (date: string): void => {
  remember(selection.pick(date));
  request(date);
};

const click = (date: string): void => {
  remember(selection.click(date));
  request(date);
};

const pickMonth = (key: string): void => {
  const day = Number(focused.value.slice(8, 10));
  const year = Number(key.slice(0, 4));
  const monthNumber = Number(key.slice(5, 7));

  calendarView.setView(NuiCalendarView.Days);

  request(
    formatIsoDate({ year, month: monthNumber, day: Math.min(day, daysInMonth(year, monthNumber)) }),
  );
};

const pickYear = (year: number): void => {
  calendarView.setMonth(`${String(year).padStart(4, '0')}-${calendarView.month.value.slice(5, 7)}`);
  calendarView.setView(NuiCalendarView.Months);
};

const goToday = (): void => {
  if (!todayDate.value) {
    return;
  }

  if (mode === NuiCalendarMode.Single && !isDisabled(todayDate.value)) {
    pick(todayDate.value);
  } else {
    calendarView.setView(NuiCalendarView.Days);
    request(todayDate.value);
  }
};

const onPointerup = (event: PointerEvent): void => {
  if (event.target instanceof Element && event.target.closest('.nui-calendar__day')) {
    return;
  }

  selection.clearArm();
};

const onPointercancel = (): void => {
  remember(selection.disarm());
};

const applyPreset = (preset: NuiDatePreset): void => {
  const range = selection.resolvePreset(preset);

  if (!range) {
    return;
  }

  model.value = range;
  picks.last = range;

  if (!range.start) {
    return;
  }

  request(range.start, { focus: FocusRequest.None });
};

provideCalendar({
  id: baseId,
  locale,
  weekStart,
  mode: () => mode,
  weekNumbers: () => weekNumbers,
  fixedWeeks: () => fixedWeeks,
  showOutsideDays: () => showOutsideDays,
  labels: () => ({
    previous: arrows.value.previous,
    next: arrows.value.next,
    month: monthLabel ?? messages.value.month,
    year: yearLabel ?? messages.value.year,
    week: weekLabel ?? messages.value.week,
  }),
  ...calendarView,
  focused,
  isRtl,
  isDisabled,
  dayState: (date, key) =>
    dayStateOf(date, key, {
      today: todayDate.value,
      disabled: isDisabled(date),
      selected: selection.selected.value,
      range: selection.range.value,
      preview: selection.preview.value,
    }),
  pickMonth,
  pickYear,
  request,
  click,
  hover: (date) => {
    selection.hovered.value = date;
  },
  arm: (date) => remember(selection.arm(date)),
  release: (date) => remember(selection.release(date)),
});

onMounted(() => {
  mounted.value = true;

  if (selectedDatesOf(model.value)[0] === undefined && today === undefined) {
    const local = clampIsoDate(localToday(), min, max);

    focused.value = local;
    calendarView.adopt(monthKeyOf(local));
  }
  watch([focusRequests, calendarView.month, calendarView.view], settle, { flush: 'post' });

  watch(model, (value) => {
    if (sameCalendarValue(value, picks.last)) {
      return;
    }

    picks.last = value;
    const first = selectedDatesOf(value)[0];

    if (!first) {
      return;
    }

    request(first, { focus: FocusRequest.None });
  });
});

defineExpose({
  focus: (date?: string) => request(date ?? focused.value, { focus: FocusRequest.Take }),
});
</script>
