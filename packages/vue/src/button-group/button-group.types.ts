export type NuiButtonGroupOrientation =
  (typeof NuiButtonGroupOrientation)[keyof typeof NuiButtonGroupOrientation];

export interface NuiButtonGroupProps {
  orientation?: NuiButtonGroupOrientation | undefined;
  label?: string | undefined;
}

export const NuiButtonGroupOrientation = {
  Horizontal: 'horizontal',
  Vertical: 'vertical',
} as const;
