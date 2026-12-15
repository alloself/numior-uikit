import type { Delivery } from '../core/submit';
import type { UseFormOptions } from './form-context';

export const createDelivery =
  <V extends object, O>(options: UseFormOptions<V, O>): Delivery<V, O> =>
  (values, helpers, output) =>
    options.schema === undefined
      ? options.onSubmit?.(values, helpers)
      : options.onSubmit?.(values, { ...helpers, output });
