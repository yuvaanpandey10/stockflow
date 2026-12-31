import { useCallback, useMemo, useRef, useState } from "react";

export type FormErrors<T extends object> = Partial<Record<keyof T, string>>;
export type FormValidator<T extends object> = (values: T) => FormErrors<T>;

export type ValidatedFormOptions<T extends object> = {
  initialValues: T;
  validate: FormValidator<T>;
  onSubmit: (values: T) => Promise<void> | void;
};

export function useValidatedForm<T extends object>({
  initialValues,
  validate,
  onSubmit,
}: ValidatedFormOptions<T>) {
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<FormErrors<T>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const submittingRef = useRef(false);

  const setField = useCallback(<K extends keyof T>(field: K, value: T[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }, []);

  const reset = useCallback(
    (nextValues: T = initialValues) => {
      setValues(nextValues);
      setErrors({});
      setFormError(null);
      setSubmitting(false);
      setSubmitted(false);
      submittingRef.current = false;
    },
    [initialValues],
  );

  const applyServerErrors = useCallback(
    (serverErrors: Record<string, string[]>) => {
      const nextErrors: Record<string, string> = {};
      for (const [field, messages] of Object.entries(serverErrors)) {
        if (Array.isArray(messages) && messages.length > 0) {
          const message = messages[0];

          if (message !== undefined) {
            nextErrors[field] = message;
          } else {
            delete nextErrors[field];
          }
        }
      }
      setErrors(nextErrors as FormErrors<T>);
    },
    [],
  );

  const submit = useCallback(async () => {
    if (submittingRef.current) return false;
    setFormError(null);
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return false;

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit(values);
      setSubmitted(true);
      return true;
    } catch (caught) {
      const candidate = caught as {
        message?: unknown;
        fieldErrors?: unknown;
      };
      if (
        candidate?.fieldErrors &&
        typeof candidate.fieldErrors === "object" &&
        !Array.isArray(candidate.fieldErrors)
      ) {
        applyServerErrors(candidate.fieldErrors as Record<string, string[]>);
      }
      setFormError(
        typeof candidate?.message === "string"
          ? candidate.message
          : "Unable to save your changes. Please try again.",
      );
      return false;
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [applyServerErrors, onSubmit, validate, values]);

  const isValid = useMemo(() => !Object.values(errors).some(Boolean), [errors]);

  return {
    values,
    errors,
    formError,
    submitting,
    submitted,
    isValid,
    setField,
    setValues,
    setErrors,
    setFormError,
    applyServerErrors,
    validate: () => {
      const nextErrors = validate(values);
      setErrors(nextErrors);
      return nextErrors;
    },
    submit,
    reset,
  };
}
