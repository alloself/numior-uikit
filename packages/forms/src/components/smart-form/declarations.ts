import { computed } from 'vue';
import { FORM_HOST, type FormContext } from '../../form/form-context';
import { entryPath } from './items';
import { NuiSmartFormEntryKind, type NuiSmartFormEntry } from './smart-form.types';
import { EntryKind } from '../../core/core.types';

export const isShown = <T>(entry: NuiSmartFormEntry<T>, values: T): boolean =>
  entry.when?.(values, undefined) ?? true;

export const declareEntries = <T extends object>(
  form: FormContext<T>,
  entries: readonly NuiSmartFormEntry<T>[],
  prefix: () => string = () => '',
  parent: () => boolean = () => true,
): void => {
  const { values } = form[FORM_HOST].engine;

  for (const entry of entries) {
    const shown = computed(() => parent() && isShown(entry, values));
    const active = (): boolean => shown.value;

    if (entry.kind === NuiSmartFormEntryKind.Section) {
      declareEntries(form, entry.fields, prefix, active);
    } else {
      form.register(() => entryPath(prefix(), entry), {
        kind: entry.kind === NuiSmartFormEntryKind.Array ? EntryKind.Group : EntryKind.Field,
        active,
        keepValue: entry.kind === NuiSmartFormEntryKind.Field ? entry.keepValue : true,
      });
    }
  }
};
