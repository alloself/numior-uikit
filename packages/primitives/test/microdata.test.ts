import { describe, expect, it } from 'vite-plus/test';
import { ref } from 'vue';
import { createNuiConfig, provideMicrodata, useMicrodata } from '../src';
import { captureSetup } from './harness/capture';

describe('microdata switch', () => {
  it('stays off until the settings or the component turn it on', () => {
    expect(captureSetup(() => useMicrodata()).value.value).toBe(false);
    expect(captureSetup(() => useMicrodata(() => true)).value.value).toBe(true);
  });

  it('follows the plugin or a provider and keeps that decision reactive', () => {
    const enabled = ref(true);

    const fromPlugin = captureSetup(() => useMicrodata(), {
      plugins: [createNuiConfig({ microdata: enabled })],
    });

    expect(fromPlugin.value.value).toBe(true);

    enabled.value = false;
    expect(fromPlugin.value.value).toBe(false);

    const fromProvider = captureSetup(() => useMicrodata(), {
      layers: [() => provideMicrodata(true)],
    });

    expect(fromProvider.value.value).toBe(true);
  });

  it('lets the own value of a component win over the settings', () => {
    const silenced = captureSetup(() => useMicrodata(() => false), {
      layers: [() => provideMicrodata(true)],
    });

    expect(silenced.value.value).toBe(false);
  });
});
