import { cloneElement, useId, type ReactElement, type ReactNode } from "react";

type ControlProps = {
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

export function Field({
  label,
  error,
  children,
  help,
  prefix,
}: {
  label: string;
  error?: string;
  children: ReactElement<ControlProps>;
  help?: ReactNode;
  prefix?: string;
}) {
  const id = useId();
  const description = [help && id + "-help", error && id + "-error"]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={prefix ? "input-prefix" : undefined}>
        {prefix && <span aria-hidden="true">{prefix}</span>}
        {cloneElement(children, {
          id,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": description || undefined,
        })}
      </div>
      {help && <small id={id + "-help"}>{help}</small>}
      {error && (
        <small id={id + "-error"} className="field-error">
          {error}
        </small>
      )}
    </div>
  );
}
