import type { NuiMessageCatalog } from '@numior/primitives';

export interface NuiBannerMessages {
  readonly close: string;
}

export const bannerMessages: NuiMessageCatalog<NuiBannerMessages> = {
  namespace: 'banner',
  en: { close: 'Close' },
  ru: { close: 'Закрыть' },
};
