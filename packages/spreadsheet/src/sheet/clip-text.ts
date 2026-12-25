const LINE_BREAKS = /\r\n?/g;

export const sameClipText = (pasted: string, copied: string): boolean =>
  pasted.replaceAll(LINE_BREAKS, '\n') === copied.replaceAll(LINE_BREAKS, '\n');
