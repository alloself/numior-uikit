import { computed, shallowRef, type ComputedRef, type ShallowRef } from 'vue';
import type { FormCore } from '../core/form-core';
import { isPromise } from '../core/maybe';
import { isClean, type Validation } from '../core/validation';

type Verdict = Readonly<ShallowRef<boolean>>;

const settle = async (verdict: ShallowRef<boolean>, check: Promise<boolean>): Promise<void> => {
  try {
    verdict.value = await check;
  } catch {
    verdict.value = false;
  }
};

const verdictOf = (check: Promise<boolean>): Verdict => {
  const verdict = shallowRef(false);

  void settle(verdict, check);

  return verdict;
};

export const createValidity = <V extends object, O>(
  core: FormCore<V, O>,
  validation: Validation<V, O>,
  shownClean: () => boolean,
): ComputedRef<boolean> => {
  const verdict = computed((): Verdict => {
    void core.engine.version.value;

    const result = validation.run();

    return isPromise(result) ? verdictOf(result.then(isClean)) : shallowRef(isClean(result));
  });

  return computed(() => shownClean() && verdict.value.value);
};
