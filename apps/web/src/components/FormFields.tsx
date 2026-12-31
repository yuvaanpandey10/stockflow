import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

type FieldChromeProps = {
  label: string;
  description?: string | undefined;
  error?: string | undefined;
  required?: boolean | undefined;
  children: ReactNode;
  id: string;
};

function FieldChrome({
  label,
  description,
  error,
  required,
  children,
  id,
}: FieldChromeProps) {
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-medium text-fg-muted">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-danger-text">
            *
          </span>
        )}
      </label>
      {description && (
        <p id={descriptionId} className="mt-1 text-xs leading-5 text-fg-muted">
          {description}
        </p>
      )}
      <div className="mt-2">{children}</div>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-1.5 text-xs font-medium text-danger-text"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function describedBy(
  description: string | undefined,
  error: string | undefined,
  id: string,
) {
  return (
    [description ? `${id}-description` : null, error ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined
  );
}

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  label: string;
  description?: string | undefined;
  error?: string | undefined;
  id?: string;
};

export function TextField({
  label,
  description,
  error,
  required,
  id: suppliedId,
  className,
  ...inputProps
}: TextFieldProps) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;

  return (
    <FieldChrome
      label={label}
      description={description}
      error={error}
      required={required}
      id={id}
    >
      <input
        {...inputProps}
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(description, error, id)}
        className={`sf-input min-h-11 w-full rounded-xl px-3 text-sm ${className ?? ""}`}
      />
    </FieldChrome>
  );
}

type TextAreaFieldProps = Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "id"
> & {
  label: string;
  description?: string | undefined;
  error?: string | undefined;
  id?: string;
};

export function TextAreaField({
  label,
  description,
  error,
  required,
  id: suppliedId,
  className,
  ...textareaProps
}: TextAreaFieldProps) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;

  return (
    <FieldChrome
      label={label}
      description={description}
      error={error}
      required={required}
      id={id}
    >
      <textarea
        {...textareaProps}
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(description, error, id)}
        className={`sf-input min-h-24 w-full rounded-xl px-3 py-2 text-sm ${className ?? ""}`}
      />
    </FieldChrome>
  );
}

type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
  label: string;
  description?: string | undefined;
  error?: string | undefined;
  id?: string;
};

export function SelectField({
  label,
  description,
  error,
  required,
  id: suppliedId,
  className,
  children,
  ...selectProps
}: SelectFieldProps) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;

  return (
    <FieldChrome
      label={label}
      description={description}
      error={error}
      required={required}
      id={id}
    >
      <select
        {...selectProps}
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(description, error, id)}
        className={`min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm ${className ?? ""}`}
      >
        {children}
      </select>
    </FieldChrome>
  );
}

export function FormErrorSummary({
  message,
  title = "Please check the form",
}: {
  message?: string | null;
  title?: string;
}) {
  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="rounded-xl border border-danger-text bg-danger-soft px-4 py-3 text-sm text-danger-text"
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{message}</p>
    </div>
  );
}
