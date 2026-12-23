const ROW_GAP = 2;

const isLength = (gap: number | undefined): gap is number => Number.isFinite(gap);

export const rowGapOf = (gap: number | undefined, lined: boolean): number => {
  if (isLength(gap)) {
    return Math.max(0, gap);
  }
  return lined ? 0 : ROW_GAP;
};

export const rowGapStyle = (gap: number): Readonly<Record<string, string>> => ({
  '--_row-gap': `${gap}px`,
});
