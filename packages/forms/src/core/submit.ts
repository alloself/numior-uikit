import { normalizePath } from '../paths/paths';
import type { FormPath, SubmittedValues } from '../paths/paths.types';
import type { ErrorControls } from './errors';
import { NuiFormError } from './form-error';
import { IDLE_SUBMISSION, type FormCore } from './form-core';
import type { FormHost } from './host';
import { toMessages } from './messages';
import { SubmitStatus, type FormMessage, type ResetOptions, type SubmitResult } from './form.types';
import { isPrunedFrom } from './prune';
import { isClean, type RunResult, type Validation } from './validation';
import { cloneValue } from '../values/clone';
import { SubmissionPhase } from './core.types';

export interface SubmitHelpers<V> {
  readonly snapshot: V;
  readonly signal: AbortSignal;
  setErrors(errors: Readonly<Record<string, string | readonly string[] | undefined>>): void;
  setFieldError(path: FormPath<V>, message: string | readonly string[] | undefined): void;
  setFormErrors(messages: readonly string[]): void;
  resetForm(options?: ResetOptions<V>): void;
}

export interface SchemaSubmitHelpers<V, O> extends SubmitHelpers<V> {
  readonly output: O | undefined;
}

export type SubmitHandler<V> = (values: SubmittedValues<V>, helpers: SubmitHelpers<V>) => unknown;

export type SchemaSubmitHandler<V, O> = (
  values: SubmittedValues<V>,
  helpers: SchemaSubmitHelpers<V, O>,
) => unknown;

export type Delivery<V, O> = (
  values: SubmittedValues<V>,
  helpers: SubmitHelpers<V>,
  output: O | undefined,
) => unknown;

export interface SubmitDeps<V extends object, O> {
  readonly core: FormCore<V, O>;
  readonly validation: Validation<V, O>;
  readonly host: FormHost<V>;
  readonly errors: ErrorControls;
  readonly deliver: Delivery<V, O>;
  readonly helpers: Omit<SubmitHelpers<V>, 'snapshot' | 'signal'>;
  readonly invalid: () => readonly string[];
  readonly formErrors: () => readonly FormMessage[];
}

interface Payload<V> {
  readonly values: SubmittedValues<V>;
  readonly snapshot: V;
}

interface Run {
  epoch: number;
  renewed: boolean;
}

const IGNORED: SubmitResult = { status: SubmitStatus.Ignored, invalid: [], formErrors: [] };

const payloadOf = <V, O>({ submitted, baseline }: RunResult<V, O>): Payload<V> => {
  if (baseline === undefined || !isPrunedFrom(submitted, baseline)) {
    throw new Error('The submitted values do not come from the form values');
  }
  return { values: submitted, snapshot: cloneValue(baseline) };
};

export const createSubmit = <V extends object, O>(deps: SubmitDeps<V, O>) => {
  const { core } = deps;

  const outcome = (status: SubmitStatus): SubmitResult => ({
    status,
    invalid: deps.invalid(),
    formErrors: deps.formErrors(),
  });

  const attemptAll = (): void => {
    core.engine.countSubmit();
    core.session.formAttempted = true;

    for (const entry of core.registry.all()) {
      entry.state.setTouched(true);
      entry.state.setAttempted(true);
    }
  };

  const reject = (error: NuiFormError): void => {
    const formMessages: string[] = [];

    for (const [path, messages] of Object.entries(error.errors)) {
      if (normalizePath(path) === '') {
        for (const entry of toMessages(messages)) {
          formMessages.push(entry);
        }
      } else {
        deps.errors.setFieldError(path, toMessages(messages));
      }
    }

    deps.errors.setFormErrors(
      error.message === '' ? formMessages : [...formMessages, error.message],
    );
  };

  const renew = (run: Run, options?: ResetOptions<V>): void => {
    if (run.epoch !== core.session.epoch) {
      deps.helpers.resetForm(options);
      return;
    }

    const submission = core.submission.value;

    core.submission.value = IDLE_SUBMISSION;
    deps.helpers.resetForm(options);
    core.submission.value = submission;
    run.epoch = core.session.epoch;
    run.renewed = true;
  };

  const deliver = async (
    run: Run,
    result: RunResult<V, O>,
    signal: AbortSignal,
  ): Promise<SubmitResult> => {
    try {
      const { values, snapshot } = payloadOf(result);

      const helpers = {
        ...deps.helpers,
        resetForm: (options?: ResetOptions<V>) => {
          renew(run, options);
        },
        snapshot,
        signal,
      };

      await deps.deliver(values, helpers, result.output);
    } catch (error) {
      if (!(error instanceof NuiFormError)) {
        throw error;
      }
      if (run.epoch !== core.session.epoch) {
        return outcome(SubmitStatus.Aborted);
      }
      reject(error);
      return outcome(SubmitStatus.Rejected);
    }
    if (run.epoch !== core.session.epoch) {
      return outcome(SubmitStatus.Aborted);
    }
    if (deps.errors.hasServerErrors()) {
      return outcome(SubmitStatus.Rejected);
    }
    if (result.baseline !== undefined && !run.renewed) {
      core.initial.value = result.baseline;
    }
    return outcome(SubmitStatus.Submitted);
  };

  const attempt = async (run: Run, signal: AbortSignal): Promise<SubmitResult> => {
    await deps.host.flush(core.registry.active());

    if (run.epoch !== core.session.epoch) {
      return outcome(SubmitStatus.Aborted);
    }
    attemptAll();

    const result = await deps.validation.validateFully(core.registry.active());

    if (run.epoch !== core.session.epoch) {
      return outcome(SubmitStatus.Aborted);
    }
    return isClean(result) ? deliver(run, result, signal) : outcome(SubmitStatus.Invalid);
  };

  return (event?: Event): Promise<SubmitResult> => {
    event?.preventDefault();

    if (core.submission.value.phase === SubmissionPhase.Running) {
      return Promise.resolve(IGNORED);
    }

    const controller = new AbortController();
    const run: Run = { epoch: core.session.epoch, renewed: false };

    core.submission.value = { phase: SubmissionPhase.Running, controller };
    deps.errors.clearServerErrors();

    const settle = (result: SubmitResult): SubmitResult => {
      if (run.epoch === core.session.epoch) {
        core.submission.value =
          result.status === SubmitStatus.Submitted
            ? { phase: SubmissionPhase.Succeeded }
            : IDLE_SUBMISSION;
      }
      return result;
    };

    const fail = (error: unknown): never => {
      if (run.epoch === core.session.epoch) {
        core.submission.value = IDLE_SUBMISSION;
      }
      throw error;
    };

    return core.tracker.track(attempt(run, controller.signal).then(settle, fail));
  };
};
