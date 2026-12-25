const BYTES_PER_PIECE = 0x8000;

export const toBase64 = (bytes: Uint8Array): string => {
  const pieces: string[] = [];

  for (let at = 0; at < bytes.length; at += BYTES_PER_PIECE) {
    pieces.push(String.fromCharCode(...bytes.subarray(at, at + BYTES_PER_PIECE)));
  }
  return btoa(pieces.join(''));
};

export const fromBase64 = (text: string): Uint8Array | undefined => {
  try {
    return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
  } catch {
    return undefined;
  }
};
