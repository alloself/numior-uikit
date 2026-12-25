<template>
  <main ref="workspace" class="workspace" :class="themeClasses" :dir="direction">
    <NuiSkipLink target="forms-title" data-testid="skip-link" />
    <header class="intro">
      <span class="eyebrow">NUMIOR UI / FOUNDATION</span>
      <h1>Свой интерфейс.<br />Общие принципы.</h1>
      <p class="description">Первые компоненты и токены будущего UI kit для Vue.</p>
      <NuiButton href="/collab" variant="outline" tone="neutral" data-testid="collab-lab-link">
        Совместная работа
      </NuiButton>
    </header>

    <section class="panel" aria-labelledby="settings-title">
      <div class="section-heading">
        <h2 id="settings-title">Настройки</h2>
        <span class="tag"
          >Схема: <span data-testid="resolved-scheme">{{ resolved }}</span></span
        >
      </div>
      <div class="settings">
        <label
          >Тема
          <select v-model="scheme" data-testid="theme">
            <option value="system">Системная</option>
            <option value="light">Светлая</option>
            <option value="dark">Тёмная</option>
          </select>
        </label>
        <label
          >Акцент
          <select v-model="accent" data-testid="accent">
            <option v-for="(label, value) in accentLabels" :key="value" :value="value">
              {{ label }}
            </option>
          </select>
        </label>
        <label
          >Плотность
          <select v-model="density" data-testid="density">
            <option value="comfortable">Комфортная</option>
            <option value="compact">Компактная</option>
          </select>
        </label>
        <label
          >Направление
          <select v-model="direction" data-testid="direction">
            <option value="ltr">LTR</option>
            <option value="rtl">RTL</option>
          </select>
        </label>
      </div>
    </section>

    <section class="panel" aria-labelledby="buttons-title">
      <div class="section-heading">
        <h2 id="buttons-title">Кнопки</h2>
        <span class="tag">NuiButton</span>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <NuiButton data-testid="primary" @click="count++">Добавить</NuiButton>
        <NuiButton tone="secondary">Вторичная</NuiButton>
        <NuiButton variant="soft">Мягкая</NuiButton>
        <NuiButton variant="outline">Контурная</NuiButton>
        <NuiButton variant="ghost">Без фона</NuiButton>
        <NuiButton variant="link">Ссылка</NuiButton>
        <NuiButton href="#buttons-title" variant="outline" tone="neutral" data-testid="link-button"
          >Как ссылка</NuiButton
        >
        <NuiButton disabled>Недоступна</NuiButton>
        <NuiButton :loading="loading" data-testid="loading" @click="loading = true"
          >Сохранить</NuiButton
        >
        <NuiButton
          variant="outline"
          tone="neutral"
          :icon="added ? 'check' : 'plus'"
          swap-icon
          data-testid="swap-icon"
          @click="added = !added"
          >В список</NuiButton
        >
      </div>
      <div class="flex flex-wrap items-center gap-2 tones">
        <NuiButton tone="success" size="sm">Успех</NuiButton>
        <NuiButton tone="warning" variant="soft">Внимание</NuiButton>
        <NuiButton tone="error" variant="outline">Удалить</NuiButton>
        <NuiButton tone="info" variant="ghost">Инфо</NuiButton>
        <NuiButton tone="neutral" size="lg" data-testid="large">Нейтральная</NuiButton>
      </div>
      <div class="flex flex-wrap items-center gap-2" data-testid="round-buttons">
        <NuiButton v-for="size in roundSizes" :key="size" round icon="plus" :size="size"
          >Добавить</NuiButton
        >
      </div>
      <p role="status">Нажатий: {{ count }}</p>
      <label class="loading-toggle"
        ><input v-model="loading" type="checkbox" data-testid="loading-toggle" /> Состояние
        загрузки</label
      >
    </section>

    <TypographySection />
    <ScaleSection />
    <ChromeSection />
    <FormsSection />
    <SignupSection />
    <OtpSection />
    <SmartFormSection />
    <WizardSection />

    <OverlaysSection />

    <FeedbackSection />
    <NavigationSection />
    <PickersSection />
    <IntlSection />
    <DatesSection />
    <UploadSection />
    <LayoutSection />
    <DataSection />
    <TreeSection />
    <ChartsSection />
    <TableSection />
    <TableDetailSection />
    <TableSheetSection />
    <BookSection />
    <TableCellsSection />
    <TableFlowSection />
    <FormulaSection />
    <EditorSection />

    <section class="panel" aria-labelledby="tokens-title">
      <h2 id="tokens-title">Один акцент — разные способы использования</h2>
      <div class="flex flex-wrap gap-2">
        <div class="swatch bg-primary text-primary-foreground rounded-md" data-testid="tailwind">
          Tailwind на токенах kit
        </div>
        <div
          class="swatch rounded-md bg-surface-muted text-foreground dark:bg-primary dark:text-primary-foreground"
          data-testid="variant"
        >
          Вариант dark: по схеме страницы
        </div>
      </div>
      <p class="text-muted-foreground">
        Tailwind-пример оформлен только на
        <a href="/tailwind.html">отдельной странице интеграции</a>.
      </p>
    </section>

    <section class="panel nested-theme nui-theme--dark" aria-labelledby="nested-title">
      <h2 id="nested-title">Локальная тёмная тема</h2>
      <p>Тема этой области независима от внешней.</p>
      <div class="flex flex-wrap gap-2">
        <NuiButton data-testid="nested">Вложенный компонент</NuiButton>
        <NuiButton
          variant="outline"
          data-testid="nested-dialog-open"
          @click="nestedDialogOpen = true"
          >Диалог в этой теме</NuiButton
        >
        <span
          class="swatch rounded-md bg-surface-muted text-foreground dark:bg-primary dark:text-primary-foreground"
          data-testid="nested-variant"
          >Вариант dark: по тёмной области</span
        >
      </div>
      <div
        class="nui-theme--light mt-3 flex flex-wrap items-center gap-2 rounded-md bg-surface p-3 text-foreground"
        data-testid="nested-light"
      >
        <NuiButton data-testid="nested-light-button">Светлая область внутри тёмной</NuiButton>
        <span
          class="swatch rounded-md bg-surface-muted text-foreground dark:bg-primary dark:text-primary-foreground"
          data-testid="nested-light-variant"
          >Вариант dark: по светлой области</span
        >
      </div>
      <NuiDialog
        v-model:open="nestedDialogOpen"
        title="Тёмный диалог"
        description="Наследует тему и направление своей области."
        data-testid="nested-dialog"
      >
        <p>Слой остаётся в DOM инициатора, поэтому тема не теряется.</p>
      </NuiDialog>
    </section>
    <footer>Закрытая разработка · MIT · <a href="/">Автономный CSS</a></footer>
  </main>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';
import { NuiButton, NuiDialog, NuiSkipLink, useColorScheme } from '@numior/vue';
import TypographySection from './TypographySection.vue';
import ScaleSection from './ScaleSection.vue';
import BookSection from './BookSection.vue';
import ChartsSection from './ChartsSection.vue';
import ChromeSection from './ChromeSection.vue';
import FormsSection from './FormsSection.vue';
import SignupSection from './SignupSection.vue';
import OtpSection from './OtpSection.vue';
import SmartFormSection from './SmartFormSection.vue';
import WizardSection from './WizardSection.vue';
import OverlaysSection from './OverlaysSection.vue';
import FeedbackSection from './FeedbackSection.vue';
import NavigationSection from './NavigationSection.vue';
import IntlSection from './IntlSection.vue';
import DatesSection from './DatesSection.vue';
import UploadSection from './UploadSection.vue';
import LayoutSection from './LayoutSection.vue';
import PickersSection from './PickersSection.vue';
import DataSection from './DataSection.vue';
import TreeSection from './TreeSection.vue';
import TableDetailSection from './TableDetailSection.vue';
import TableSection from './TableSection.vue';
import TableSheetSection from './TableSheetSection.vue';
import TableCellsSection from './TableCellsSection.vue';
import TableFlowSection from './TableFlowSection.vue';
import FormulaSection from './FormulaSection.vue';
import EditorSection from './EditorSection.vue';
import { usePausedAway } from './use-paused-away';

const density = ref('comfortable');
const direction = ref<'ltr' | 'rtl'>('ltr');
const roundSizes = ['xs', 'sm', 'md', 'lg'] as const;
const accent = ref('indigo');
const count = ref(0);
const loading = ref(false);
const added = ref(false);
const nestedDialogOpen = ref(false);
const workspace = useTemplateRef<HTMLElement>('workspace');
const { scheme, resolved } = useColorScheme({ scope: workspace });

const themeClasses = computed(() => [
  `nui-theme--${scheme.value}`,
  `nui-theme--accent-${accent.value}`,
  { 'nui-theme--density-compact': density.value === 'compact' },
]);

usePausedAway(workspace);

const accentLabels = {
  indigo: 'Индиго',
  blue: 'Синий',
  violet: 'Фиолетовый',
  emerald: 'Изумруд',
  teal: 'Бирюзовый',
  rose: 'Роза',
  orange: 'Оранжевый',
  amber: 'Янтарь',
  slate: 'Графит',
};
</script>
