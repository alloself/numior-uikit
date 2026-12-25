export const isTaken = (offer: (preventDefault: () => void) => void): boolean => {
  let taken = false;

  offer(() => {
    taken = true;
  });

  return taken;
};
