import { useState, type ReactNode } from 'react';

/** Password input with a labelled show/hide button (the old icon-only toggle had no name). */
export function PasswordField({
  id, label, value, onChange, autoComplete, minLength, help, labelAside, required = true,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  minLength?: number;
  help?: string;
  /** e.g. a "Forgot password?" link shown on the label row */
  labelAside?: ReactNode;
  required?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="form-group">
      <div className="au-label-row">
        <label htmlFor={id}>{label}</label>
        {labelAside}
      </div>
      <div className="au-password">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          aria-describedby={help ? `${id}-help` : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="au-password-toggle"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          aria-controls={id}
        >
          <i className={show ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'} aria-hidden="true"></i>
        </button>
      </div>
      {help && <p className="form-help" id={`${id}-help`}>{help}</p>}
    </div>
  );
}
