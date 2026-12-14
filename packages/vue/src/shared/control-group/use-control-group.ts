import { useMutationObserver, useResizeObserver } from '@vueuse/core';
import { sortBy } from 'lodash-es';
import { computed, onMounted, onScopeDispose, shallowRef, toValue, watch } from 'vue';
import { createCollection, useDirection, useListNavigation } from '@numior/primitives';
import { useEdgeScroll } from '../use-edge-scroll';
import type { ControlGroup, ControlGroupMember, ControlGroupOptions } from './control-group.types';

const sameOrder = (left: readonly ControlGroupMember[], right: readonly ControlGroupMember[]) =>
  left.every((member, index) => member === right[index]);

export const useControlGroup = (options: ControlGroupOptions): ControlGroup => {
  const { root, track, selected, chosen, edges, measure } = options;
  const items = createCollection<string>();
  const members = shallowRef<readonly ControlGroupMember[]>([]);
  const observed = shallowRef<HTMLElement[]>([]);
  const direction = useDirection(track);
  const orientation = () => toValue(options.orientation);
  const roving = () => toValue(options.roving) ?? true;
  let seen: readonly HTMLElement[] = [];

  const restingKey = computed(() => {
    let first: string | undefined;

    for (const member of members.value) {
      if (member.disabled()) {
        continue;
      }

      const key = member.key();

      if (selected(key)) {
        return key;
      }
      first ??= key;
    }

    return chosen() ? undefined : first;
  });

  const resting = (): HTMLElement | undefined =>
    restingKey.value === undefined ? undefined : items.get(restingKey.value);

  const navigation = useListNavigation(root, {
    items: items.elements,
    orientation,
    loop: true,
    typeahead: false,
    resting,
  });

  const scroll = edges === undefined ? undefined : useEdgeScroll({ ...edges, track, direction });

  const join = (member: ControlGroupMember): void => {
    members.value = [...members.value, member];

    onScopeDispose(() => {
      members.value = members.value.filter((known) => known !== member);
    });
  };

  const collect = (): void => {
    const found = items.elements();

    if (found === seen) {
      return;
    }

    seen = found;
    observed.value = [...found];

    const places = new Map(found.map((element, index) => [element, index]));

    const ordered = sortBy(members.value, (member) => {
      const element = items.get(member.key());

      return element === undefined ? found.length : (places.get(element) ?? found.length);
    });

    if (sameOrder(ordered, members.value)) {
      return;
    }

    members.value = ordered;
  };

  const markOverflow = (): void => {
    scroll?.markOverflow();
    measure?.();
  };

  const refit = (): void => {
    markOverflow();
    scroll?.keepFollowed();
  };

  const onFocusout = (event: FocusEvent): void => {
    const next = event.relatedTarget;

    if (next instanceof Node && root.value?.contains(next)) {
      return;
    }

    navigation.reset();
  };

  onMounted(() => {
    if (roving()) {
      navigation.reset();
    }
    collect();
    scroll?.follow(resting, 'instant');

    watch([restingKey, orientation], markOverflow, { immediate: true, flush: 'post' });

    watch(restingKey, () => scroll?.follow(resting, scroll.glide()), { flush: 'post' });

    useResizeObserver(track, refit);
    useResizeObserver(observed, refit);
    useMutationObserver(track, collect, { childList: true, subtree: true });
  });

  return {
    items,
    direction,
    listeners: {
      onKeydown: (event) => {
        navigation.onKeydown(event);
      },
      onFocusin: (event) => {
        navigation.onFocusin(event);
      },
      onFocusout,
    },
    restingKey,
    join,
    tabindexOf: (key) => (restingKey.value === key ? 0 : -1),
    resting,
    focusResting: () => {
      (resting() ?? items.elements()[0])?.focus();
    },
    page: (steps) => scroll?.page(steps),
  };
};
