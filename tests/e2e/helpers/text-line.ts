export const lineAxis = (line: Element): number => {
  const style = getComputedStyle(line);

  return (
    line.getBoundingClientRect().top +
    line.clientTop +
    Number.parseFloat(style.paddingBlockStart) +
    Number.parseFloat(style.lineHeight) / 2
  );
};
