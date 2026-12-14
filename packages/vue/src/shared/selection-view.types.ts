export type NuiSelectionView = (typeof NuiSelectionView)[keyof typeof NuiSelectionView];

export const NuiSelectionView = { Chips: 'chips', Count: 'count' } as const;
