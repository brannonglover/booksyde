type Props = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  name: string;
  error?: string;
  hint?: React.ReactNode;
  aside?: React.ReactNode;
};

/** Field's many-lined sibling (see (auth)/fields.tsx). */
export function TextArea({ label, name, error, hint, aside, ...input }: Props) {
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={name} className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
          {label}
        </label>
        {aside}
      </div>
      <textarea
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full resize-y rounded-xl border bg-surface-raised px-4 py-3 text-base text-text outline-none placeholder:text-muted/70 focus:border-text/40 focus:ring-4 focus:ring-highlight/20 ${error ? "border-accent" : "border-border"}`}
        {...input}
      />
      {error ? (
        <p id={`${name}-error`} className="text-sm text-accent">
          {error}
        </p>
      ) : hint ? (
        <div id={`${name}-hint`} className="text-sm text-muted">
          {hint}
        </div>
      ) : null}
    </div>
  );
}
