import type { IconSource } from '@numior/primitives';
import type { NuiTone } from '../shared/scale.types';

export type NuiBannerVariant = (typeof NuiBannerVariant)[keyof typeof NuiBannerVariant];

export type NuiBannerPlacement = (typeof NuiBannerPlacement)[keyof typeof NuiBannerPlacement];

export interface NuiBannerProps {
  variant?: NuiBannerVariant | undefined;
  placement?: NuiBannerPlacement | undefined;
  tone?: NuiTone | undefined;
  title?: string | undefined;
  description?: string | undefined;
  icon?: IconSource | undefined;
  hideIcon?: boolean | undefined;
  closable?: boolean | undefined;
  closeLabel?: string | undefined;
}

export const NuiBannerVariant = { Soft: 'soft', Outline: 'outline', Solid: 'solid' } as const;

export const NuiBannerPlacement = { Inline: 'inline', Edge: 'edge' } as const;
