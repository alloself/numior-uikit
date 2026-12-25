export const isFieldFilled = (): boolean => {
  const field = document.activeElement;

  return (
    (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) &&
    field.value !== ''
  );
};
