"use client";

/* ═══════════════════════════════════════════════════════════════════════
   Tirbeo — the app UI kit

   The ONE implementation of every control the accounts app and MyProfile
   draw: buttons, fields, OTP boxes, sheets, chrome. Both apps re-export
   this module, so a button in one app and a button in the other are the
   same code and the same classes — not two lookalikes that drift.

   The skins live in the app stylesheet (`.btn*`, `.sheet-*`, `.tb-*`) and
   every colour comes from a token, so the kit only decides structure.
   ═══════════════════════════════════════════════════════════════════════ */

import type {
  ButtonHTMLAttributes,
  CSSProperties,
  InputHTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import {
  cloneElement,
  createContext,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search, X } from "./react";
import { haptic } from "./haptics";

/** Class joiner — keeps conditional class lists readable. */
export function cn(...parts: Array<string | false | null | undefined | 0 | 0n>): string {
  return parts.filter(Boolean).join(" ");
}

/* ── Feedback ────────────────────────────────────────────────────────── */

/** The fleet's one in-flight mark: a ring in the colour of the label beside
 *  it. `size` sets the box; the geometry belongs to `.spinner`. */
export function Spinner({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cn("spinner", className)}
      style={{ "--spinner-size": `${size}px` } as CSSProperties}
      aria-hidden="true"
    />
  );
}

/** A block of the page that hasn't arrived yet — the fleet's shimmer. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("skeleton block", className)} />;
}

/** Inline error/success line on the auth screens — replaces toasts. */
export function FormNotice({ notice }: { notice?: { msg: string; tone: "error" | "success" } | null }) {
  return (
    <div className={notice ? "form-notice-slot has-notice" : "form-notice-slot"}>
      <div className="form-notice-inner">
        {notice ? (
          <p role={notice.tone === "error" ? "alert" : "status"} className={"form-notice form-notice-" + notice.tone}>
            {notice.msg}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/* ── Buttons ─────────────────────────────────────────────────────────── */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "link";
export type ButtonSize = "sm" | "md" | "lg";

/* The skins, written once. They name the unlayered `.btn-*` classes in the
   app stylesheet rather than spelling the shape out as utilities — the recipe
   lives in one place, and a stray `px-*` at a call site cannot re-shape a
   button. */
const FILL = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-danger",
} as const;

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary: FILL.primary,
  secondary: FILL.secondary,
  ghost: "btn-quiet",
  danger: FILL.danger,
  /* A link is not a pill — the base class names it, no second fill. */
  link: "",
};

const BUTTON_SIZE: Record<ButtonSize, string> = {
  sm: "btn-sm",
  md: "",
  lg: "btn-lg",
};

/** Every action button is built from this one component, so a "Save" and a
 *  "Delete" can't drift apart in size, only in fill. */
export function Button({
  variant = "primary",
  size = "md",
  block,
  loading,
  icon,
  children,
  className,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      {...rest}
      type={rest.type ?? "button"}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        variant === "link" ? "btn-link" : "btn touch-manipulation",
        BUTTON_VARIANT[variant],
        BUTTON_SIZE[size],
        block && "w-full",
        className,
      )}
    >
      {loading ? <Spinner size={16} /> : icon}
      {children}
    </button>
  );
}

/** Every settings action is built from these two, so a "Save" and a
 *  "Delete" can't drift apart in size, only in fill. */
export const PILL_BASE = "btn w-full max-w-full";

export const PILL_FILL = {
  primary: FILL.primary,
  danger: FILL.danger,
  /** The quiet action beside a loud one — the plain plate, one step back. */
  outline: FILL.secondary,
} as const;

/** Disabled plates are CSS; this is for a disabled pill that is a Link. */
export const PILL_DISABLED = "pointer-events-none";

/** Full-width primary action — the one fill a screen spends. */
export function PrimaryButton({
  children,
  loading = false,
  className,
  size = "lg",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; size?: ButtonSize }) {
  return (
    <Button
      {...rest}
      variant="primary"
      size={size}
      block
      loading={loading}
      className={cn("select-none disabled:scale-100", className)}
    >
      {children}
    </Button>
  );
}

/** Full-width secondary action — the quiet pill beside a loud one. */
export function SecondaryButton({
  children,
  className,
  size = "lg",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { size?: ButtonSize }) {
  return (
    <Button {...rest} variant="secondary" size={size} block className={className}>
      {children}
    </Button>
  );
}

/** Inline text action. A text button is still a button: 44px hit area and a
 *  colour that carries the affordance. */
export function TextButton({
  children,
  className,
  ...rest
}: { children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      type={rest.type ?? "button"}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-headline text-accent-text",
        "transition-colors hover:text-fg active:text-text-2 disabled:opacity-45",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Round icon button — transport and toolbar circles. The default is 40px,
 *  but any caller that supplies its own `size-…` class keeps it. */
export function IconButton({
  label,
  icon,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: ReactNode }) {
  const sized = /(^|\s)size-/.test(className ?? "");
  return (
    <button
      {...rest}
      type={rest.type ?? "button"}
      aria-label={label}
      title={label}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full text-fg outline-none",
        !sized && "size-10",
        "transition-colors duration-100 hover:bg-hover active:bg-field-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        "disabled:pointer-events-none disabled:opacity-45",
        className,
      )}
    >
      {icon}
    </button>
  );
}

/** A macOS-style outline eye for the password reveal control. */
function EyeIcon({ off = false }: { off?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-[20px]"
    >
      {off ? (
        <>
          <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
          <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
          <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
          <path d="m2 2 20 20" />
        </>
      ) : (
        <>
          <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

/** The reveal toggle on a password field. */
export function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <IconButton
      label={shown ? "Hide password" : "Show password"}
      aria-pressed={shown}
      onClick={() => {
        haptic("light");
        onToggle();
      }}
      icon={<EyeIcon off={shown} />}
      className="relative size-9 text-text-4 hover:bg-hover hover:text-fg after:absolute after:-inset-1.5 after:content-['']"
    />
  );
}

/* ── Form controls ───────────────────────────────────────────────────── */

/* One field skin for both apps: a 6px plate with a hairline that only firms
   up on hover/focus — no accent border, no glow ring. Transparent background. */
const CONTROL =
  "w-full rounded-xl border border-border bg-transparent px-3.5 text-callout text-fg outline-none " +
  "placeholder:text-placeholder " +
  "transition-[border-color,background-color] duration-150 " +
  "hover:border-border-strong hover:bg-transparent " +
  "focus:border-border-strong focus:bg-transparent focus:outline-none " +
  "disabled:opacity-50";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid, ...rest }, ref) {
    return (
      <input
        ref={ref}
        {...rest}
        aria-invalid={invalid || undefined}
        className={cn(CONTROL, "h-14", invalid && "!border-danger", className)}
      />
    );
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ className, invalid, rows = 4, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      {...rest}
      aria-invalid={invalid || undefined}
      className={cn(CONTROL, "resize-none py-3 leading-relaxed", invalid && "!border-danger", className)}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { options: string[] }>(
  function Select({ className, options, ...rest }, ref) {
    return (
      <div className="relative">
        <select
          ref={ref}
          {...rest}
          className={cn(CONTROL, "h-12 cursor-pointer appearance-none pr-11 [&>option]:bg-card", className)}
        >
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-text-4" />
      </div>
    );
  },
);

type FieldBase = {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  /** Settings lists wrap their fields in the row padding; auth forms don't. */
  padded?: boolean;
};

type FieldInputProps = FieldBase & {
  /** Sits on the label's line, right-aligned — "Forgot password?". */
  labelAction?: ReactNode;
  /** Glyph after the value, on the baseline — a reveal toggle, a unit. */
  trailing?: ReactNode;
  containerClassName?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "children">;

type FieldWrapProps = FieldBase & {
  action?: ReactNode;
  children: ReactNode;
};

function isWrapField(props: FieldInputProps | FieldWrapProps): props is FieldWrapProps {
  return "children" in props && props.children !== undefined;
}

/**
 * Label + control + hint/error. Two call shapes, one drawing:
 *   <Field label="Email" value={v} onChange={…} />      the control itself
 *   <Field label="Email"><Input … /></Field>             a wrapper
 * The label sits outside the input's own `<label>` when an action rides
 * beside it, so the field is still named by its label alone.
 */
export function Field(props: FieldInputProps | FieldWrapProps) {
  const uid = useId();
  const noteId = `${uid}-note`;

  if (isWrapField(props)) {
    const { label, hint, error, action, children, className, padded = true } = props;
    const control = isValidElement(children)
      ? cloneElement(children as ReactElement<Record<string, unknown>>, {
          id: (children.props as { id?: string }).id ?? `${uid}-field`,
          ...(label ? { "aria-labelledby": `${uid}-label` } : null),
          ...(error || hint ? { "aria-describedby": noteId } : null),
        })
      : children;

    return (
      <div className={cn(padded && "px-4 py-4 sm:px-5", className)}>
        {label ? (
          <div className="mb-2 flex items-center justify-between gap-3">
            <span id={`${uid}-label`} className="tb-label mb-0">
              {label}
            </span>
            {action}
          </div>
        ) : null}
        <label className="block">{control}</label>
        {error ? (
          <p id={noteId} role="alert" className="tb-hint tb-error">
            {error}
          </p>
        ) : hint ? (
          <p id={noteId} className="tb-hint max-w-[62ch]">
            {hint}
          </p>
        ) : null}
      </div>
    );
  }

  const {
    label,
    labelAction,
    hint,
    error,
    containerClassName,
    trailing,
    className,
    id,
    padded,
    ...inputProps
  } = props;
  void padded;
  const fieldId = id || `${uid}-field`;
  return (
    <div className={containerClassName}>
      {label || labelAction ? (
        <div className="tb-label-row">
          {label ? (
            <label htmlFor={fieldId} className="tb-label">
              {label}
            </label>
          ) : (
            <span />
          )}
          {labelAction || null}
        </div>
      ) : null}
      <div className="relative">
        <input
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
          className={cn(CONTROL, "h-14", trailing && "pr-12", error && "!border-danger", className)}
          {...inputProps}
        />
        {trailing ? <span className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</span> : null}
      </div>
      <div className={error || hint ? "field-note-slot has-note" : "field-note-slot"}>
        <div className="field-note-inner">
          {error ? (
            <p id={`${fieldId}-error`} role="alert" className="tb-hint tb-error">
              {error}
            </p>
          ) : hint ? (
            <p id={`${fieldId}-hint`} className="tb-hint">
              {hint}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Comment-box style field — same skin as Field, roomier body. */
export function TextAreaField({
  label,
  error,
  hint,
  containerClassName,
  id,
  className,
  rows = 2,
  ...textProps
}: {
  label?: string;
  error?: string;
  hint?: ReactNode;
  containerClassName?: string;
  rows?: number;
} & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <div className={containerClassName}>
      {label ? (
        <label htmlFor={fieldId} className="tb-label">
          {label}
        </label>
      ) : null}
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        className={cn(CONTROL, "resize-none py-3 leading-relaxed", error && "!border-danger", className)}
        {...textProps}
      />
      {error ? (
        <p id={`${fieldId}-error`} role="alert" className="tb-hint tb-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="tb-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A password box with the usual way to check what was typed in it. */
export function PasswordField({
  value,
  onChange,
  onKeyDown,
  placeholder = "Your password",
  autoComplete = "current-password",
  autoFocus = false,
  disabled,
  label,
  labelAction,
  hint,
  error,
  shown,
  onToggleShown,
  ...rest
}: {
  value: string;
  onChange: (next: string) => void;
  onKeyDown?: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  placeholder?: string;
  autoComplete?: "current-password" | "new-password" | "off";
  autoFocus?: boolean;
  disabled?: boolean;
  label?: ReactNode;
  labelAction?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  name?: string;
  /** Controlled reveal, for screens that already track it. */
  shown?: boolean;
  onToggleShown?: () => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type">) {
  const [visible, setVisible] = useState(false);
  const open = shown ?? visible;
  const toggle = onToggleShown ?? (() => setVisible((v) => !v));

  return (
    <Field
      {...rest}
      label={label}
      labelAction={labelAction}
      hint={hint}
      error={error}
      type={open ? "text" : "password"}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      disabled={disabled}
      trailing={<PasswordToggle shown={open} onToggle={toggle} />}
    />
  );
}

/** Select — same hairline treatment as Field. */
export function SelectField({
  label,
  value,
  onChange,
  options,
  className = "",
  id,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
  id?: string;
}) {
  const autoId = useId();
  const fieldId = id || autoId;
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={fieldId} className="tb-label">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          id={fieldId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(CONTROL, "h-12 cursor-pointer appearance-none pr-11 [&>option]:bg-card")}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-text-4" />
      </div>
    </div>
  );
}

/** Search field — the quiet pill the rail and phone lists use. */
export function SearchField({
  value,
  onChange,
  placeholder = "Search",
  autoFocus,
  onKeyDown,
  inputRef,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  onKeyDown?: (e: ReactKeyboardEvent<HTMLInputElement>) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
      <input
        ref={inputRef}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        type="search"
        aria-label={placeholder}
        className={cn(
          CONTROL,
          "h-10 rounded-full border-transparent bg-transparent pr-10 pl-10",
          "[&::-webkit-search-cancel-button]:hidden",
        )}
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1.5 text-muted outline-none transition-colors hover:text-fg after:absolute after:-inset-2 after:content-['']"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

/** Consent — a hairline square that fills when checked. A span, not a button,
 *  because labels carry Terms/Privacy buttons and a button may not nest. */
export function ConsentCheck({
  checked,
  onChange,
  label,
  className = "",
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <span
      id={id}
      role="checkbox"
      aria-checked={checked}
      tabIndex={0}
      onClick={() => onChange(!checked)}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          onChange(!checked);
        }
      }}
      className={cn(
        "group flex w-full cursor-pointer items-start gap-3 rounded-xl text-left transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-press",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-[1px] grid size-5 shrink-0 place-items-center rounded-[5px] border border-border-strong transition-colors duration-150",
          checked ? "border-accent bg-accent" : "group-hover:border-border-hover",
        )}
      >
        {checked ? (
          <svg
            viewBox="0 0 24 24"
            className="size-3.5 text-accent-fg"
            fill="none"
            stroke="currentColor"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : null}
      </span>
      <span className="min-w-0 flex-1 text-subhead text-text-2">{label}</span>
    </span>
  );
}

/* ── OTP ─────────────────────────────────────────────────────────────── */

/**
 * A one-time-code input: one box per digit, auto-advance, backspace steps
 * back, paste spreads across the boxes — and the three routes an emailed
 * code actually arrives by:
 *
 *   1. the browser's own `one-time-code` autofill (iOS "From Mail", Android,
 *      password managers), which inserts the whole code into the focused box;
 *   2. a paste — the whole code lands in one box;
 *   3. the clipboard, read once when a box is first focused, so a code the
 *      reader copied from their inbox fills itself.
 *
 * SMS is covered by the WebOTP API where the browser offers it. `onComplete`
 * fires once each time the boxes reach a full code — the screens use it to
 * submit without making the reader reach for the button.
 */
type OtpCommonProps = {
  length?: number;
  label?: string;
  error?: boolean;
  autoFocus?: boolean;
  onComplete?: (code: string) => void;
  /** Submit the surrounding form as soon as the code is complete. */
  autoSubmit?: boolean;
  /** Called on Enter once the boxes hold a full code. */
  onEnter?: () => void;
  inputMode?: "numeric" | "text";
  pattern?: string;
  /** Read a full code from the clipboard on first focus. Off for email codes,
      where whatever was last copied is rarely the code just sent. */
  clipboardAutofill?: boolean;
  className?: string;
};

/* The two call shapes the apps were written against: a single string (the
   accounts screens) and one slot per box (the settings screens). Both draw
   the identical boxes; only the value shape the caller keeps differs. */
export function OtpInput(
  props: OtpCommonProps & { value: string[]; onChange: (next: string[]) => void },
): ReactElement;
export function OtpInput(
  props: OtpCommonProps & { value: string; onChange: (next: string) => void },
): ReactElement;
export function OtpInput({
  value,
  onChange,
  length = 6,
  label = "Verification code",
  error = false,
  autoFocus = true,
  onComplete,
  autoSubmit = false,
  onEnter,
  inputMode = "numeric",
  pattern = "[0-9]*",
  clipboardAutofill = true,
  className,
}: OtpCommonProps & {
  value: string | string[];
  onChange: (next: never) => void;
}) {
  const asArray = Array.isArray(value);
  const current = asArray ? (value as string[]) : Array.from({ length }, (_, i) => (value as string)[i] || "");
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const emit = (chars: string[]) => {
    (onChangeRef.current as (next: string | string[]) => void)(
      asArray ? chars : chars.join("").replace(/\s+$/, ""),
    );
  };
  const valueRef = useRef(current.join(""));
  valueRef.current = current.join("");
  const groupRef = useRef<HTMLDivElement>(null);
  const clipboardTried = useRef(false);
  const completedRef = useRef<string | null>(null);

  const commit = useCallback(
    (chars: string[], fromIndex: number) => {
      emit(chars);
      const done = chars.join("").replace(/\s/g, "");
      if (done.length === length) {
        if (completedRef.current !== done) {
          completedRef.current = done;
          onComplete?.(done);
          if (autoSubmit) {
            /* Submitted after React has committed this keystroke, not from
               inside the event that produced it. `requestSubmit()` dispatches
               synchronously, so calling it here would run the form's handler
               against the state from before the last digit — a form that
               still held five of six. One tick later the code is in the
               parent's state and the submit reads what the reader sees. */
            const form = groupRef.current?.closest("form");
            if (form) window.setTimeout(() => form.requestSubmit(), 0);
          }
        }
      } else {
        completedRef.current = null;
      }
      if (fromIndex >= 0) refs.current[Math.min(fromIndex, length - 1)]?.focus();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [length, onComplete, autoSubmit, asArray],
  );

  /* Spread whatever arrived (autofill, paste, one keypress) from `start`. */
  const apply = useCallback(
    (start: number, raw: string) => {
      const digits = raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
      const chars = Array.from({ length }, (_, j) => valueRef.current[j] || "");
      if (!digits) {
        chars[start] = "";
        commit(chars, start);
        return;
      }
      const next = digits.slice(0, length - start);
      for (let k = 0; k < next.length; k += 1) chars[start + k] = next[k];
      commit(chars, start + next.length);
    },
    [commit, length],
  );

  /* SMS one-time codes, where the platform supports WebOTP. Email has no
     equivalent API — it rides the `one-time-code` autofill and the clipboard. */
  useEffect(() => {
    const credentials = (navigator as Navigator & {
      credentials?: { get?: (opts: unknown) => Promise<{ code?: string } | null> };
    })?.credentials;
    if (!credentials?.get || typeof window === "undefined" || !window.isSecureContext) return;
    const controller = new AbortController();
    let live = true;
    credentials
      .get({ otp: { transport: ["sms"] }, signal: controller.signal })
      .then((credential) => {
        const code = (credential?.code || "").replace(/[^a-zA-Z0-9]/g, "");
        if (!live || code.length !== length) return;
        if (valueRef.current.replace(/\s/g, "").length >= length) return;
        (onChangeRef.current as (next: string | string[]) => void)(
          asArray ? Array.from(code) : code,
        );
        completedRef.current = code;
        onComplete?.(code);
      })
      .catch(() => {
        /* no SMS credential, dismissed, or unsupported — nothing to do */
      });
    return () => {
      live = false;
      controller.abort();
    };
    // Runs once per mount: the credential request is for the code that was
    // just sent, and re-asking on every keystroke would prompt repeatedly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* A code copied from the inbox is the common desktop route. Read the
     clipboard once, on the first focus (a user gesture), and only when the
     boxes are still empty and the clipboard holds exactly a code. */
  async function readClipboardOnce() {
    if (clipboardTried.current) return;
    clipboardTried.current = true;
    if (valueRef.current.replace(/\s/g, "").length) return;
    try {
      const text = await navigator.clipboard?.readText?.();
      if (!text) return;
      const code = text.replace(/[^a-zA-Z0-9]/g, "");
      const trimmed = text.trim();
      if (code.length === length && trimmed.length <= length + 8) apply(0, code);
    } catch {
      /* permission denied or insecure context — paste still works */
    }
  }

  return (
    <div ref={groupRef} className={cn("flex justify-center gap-2", className)} role="group" aria-label={label}>
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode={inputMode}
          pattern={pattern}
          maxLength={1}
          autoComplete={i === 0 ? "one-time-code" : "off"}
          name={i === 0 ? "one-time-code" : undefined}
          enterKeyHint={i === length - 1 ? "done" : "next"}
          autoFocus={autoFocus && i === 0}
          aria-label={`${label} digit ${i + 1} of ${length}`}
          value={current[i] || ""}
          onFocus={(e) => {
            e.currentTarget.select();
            if (clipboardAutofill) void readClipboardOnce();
          }}
          onChange={(e) => apply(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              if (current[i]) {
                e.preventDefault();
                apply(i, "");
              } else if (i > 0) {
                e.preventDefault();
                refs.current[i - 1]?.focus();
                refs.current[i - 1]?.select();
              }
              return;
            }
            if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
            if (e.key === "ArrowRight" && i < length - 1) refs.current[i + 1]?.focus();
            if (e.key === "Enter") {
              const complete = valueRef.current.replace(/\s/g, "").length === length;
              if (onEnter) {
                e.preventDefault();
                if (complete) onEnter();
                return;
              }
              const form = e.currentTarget.form;
              if (form && complete) {
                e.preventDefault();
                form.requestSubmit();
              }
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            apply(i, e.clipboardData.getData("text"));
          }}
          className={cn(
            "h-14 min-w-0 flex-1 rounded-xl border border-border bg-transparent text-center text-title2 font-semibold text-fg outline-none",
            "transition-[border-color,background-color,box-shadow,transform] duration-150 placeholder:text-placeholder",
            "hover:border-border-strong hover:bg-transparent focus:border-accent-solid focus:bg-transparent",
            "focus:shadow-[0_0_0_3px_var(--accent-soft-ring)]",
            current[i] && "otp-box--filled",
            error && "!border-danger",
          )}
        />
      ))}
    </div>
  );
}

/** The old name the accounts screens were written against. */
export const OtpBoxes = OtpInput;

/* ── Selection ───────────────────────────────────────────────────────── */

/** Segmented control. Exactly one option is active — a plate container with a
 *  raised pill on the choice. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = "md",
  block = true,
  label,
  className,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (next: T) => void;
  size?: "sm" | "md";
  block?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("flex gap-1 rounded-[10px] border border-border bg-surface-2 p-1", block && "w-full", className)}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              if (!active) haptic("selection");
              onChange(opt.value);
            }}
            className={cn(
              "flex-1 rounded-[7px] text-center font-semibold whitespace-nowrap",
              "transition-all duration-150",
              size === "sm" ? "h-8 text-footnote" : "h-9 text-subhead",
              active
                ? "bg-card text-fg shadow-[var(--shadow-ambient)]"
                : "bg-transparent text-text-3 hover:text-fg",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** Toggle chip — the filter and jump pills. */
export function Chip({
  active,
  onClick,
  children,
  dot,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; children: ReactNode; dot?: ReactNode }) {
  return (
    <button
      {...rest}
      type="button"
      aria-pressed={active || undefined}
      onClick={(e) => {
        if (onClick) haptic("selection");
        onClick?.(e);
      }}
      className={cn(
        "inline-flex min-h-9 touch-manipulation items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-footnote font-semibold whitespace-nowrap outline-none transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        active
          ? "border-transparent bg-[var(--ig-btn)] text-white hover:bg-[var(--ig-btn-hover)]"
          : "border-transparent bg-fill text-text-2 hover:bg-fill-hover hover:text-fg",
        className,
      )}
    >
      {dot}
      {children}
    </button>
  );
}

/** The rounded colour square Settings puts in front of a destination. */
export function GlyphTile({
  size = "md",
  children,
  className,
}: {
  tint?: string;
  size?: "sm" | "md" | "lg";
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center",
        size === "sm" && "[&_svg]:size-[19px]",
        size === "md" && "[&_svg]:size-[21px]",
        size === "lg" && "[&_svg]:size-[26px]",
        "text-text-3",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon ? (
        <span className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-border bg-card text-text-4">
          {icon}
        </span>
      ) : null}
      <p className="text-callout font-semibold">{title}</p>
      {description ? <p className="mt-2 max-w-[36ch] text-small leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** Height-animated collapse. Children stay mounted, so form state survives. */
export function Disclosure({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        className,
      )}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

/* ── Sheet ───────────────────────────────────────────────────────────── */

/** Lets SheetActions route Cancel through the sheet's exit animation. */
const SheetDeferredClose = createContext<(() => void) | null>(null);

/**
 * Bottom sheet on phones, centred dialog from `sm` up. Portalled to
 * <body>, scroll-locked, Escape-dismissible, with a Tab trap.
 */
export function Sheet({
  title,
  description,
  icon,
  onClose,
  footer,
  children,
  width = "md",
}: {
  title?: string;
  description?: ReactNode;
  icon?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  children?: ReactNode;
  width?: "md" | "lg";
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    },
    [],
  );
  function startClose() {
    if (closing) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(() => closeRef.current(), 300);
  }

  /* A sheet that is refused — edit-profile's X when a required field is still
     empty — must heal: the exit animation leaves the panel out of sight while
     its full-screen wrapper still swallows clicks, so it looks frozen. */
  useEffect(() => {
    if (!closing) return;
    const t = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const scrim = panel.closest('[role="dialog"]')?.firstElementChild;
      const faded = scrim ? Number(getComputedStyle(scrim).opacity) < 0.05 : false;
      const slidOut = panel.getBoundingClientRect().top >= window.innerHeight - 4;
      if (faded || slidOut) {
        setClosing(false);
        setDrag(null);
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [closing]);

  useOverlay(startClose);

  const [isPhone, setIsPhone] = useState(false);
  const [tall, setTall] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const apply = () => setIsPhone(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      setTall(body.scrollHeight - body.clientHeight > 4);
    });
    ro.observe(body);
    return () => ro.disconnect();
  }, []);

  const [drag, setDrag] = useState<{ y: number; releasing: boolean } | null>(null);
  const dragMeta = useRef({ startY: 0, lastY: 0, lastT: 0, v: 0 });
  const snapTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (snapTimer.current) window.clearTimeout(snapTimer.current);
    },
    [],
  );

  function onDragStart(e: ReactPointerEvent<HTMLDivElement>) {
    if (closing || drag !== null) return;
    if (!window.matchMedia("(max-width: 640px)").matches) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragMeta.current = { startY: e.clientY, lastY: e.clientY, lastT: performance.now(), v: 0 };
    setDrag({ y: 0, releasing: false });
  }
  function onDragMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!drag || drag.releasing) return;
    const m = dragMeta.current;
    const now = performance.now();
    const dt = Math.max(1, now - m.lastT);
    m.v = (e.clientY - m.lastY) / dt;
    m.lastY = e.clientY;
    m.lastT = now;
    setDrag({ y: e.clientY - m.startY, releasing: false });
  }
  function onDragEnd() {
    if (!drag || drag.releasing) return;
    const { y } = drag;
    const flickDown = dragMeta.current.v > 0.65;
    if (y > 110 || (flickDown && y > 40)) {
      setDrag({ y: window.innerHeight, releasing: true });
      closeTimer.current = window.setTimeout(() => closeRef.current(), 330);
    } else {
      setDrag({ y: 0, releasing: true });
      snapTimer.current = window.setTimeout(() => setDrag(null), 260);
    }
  }
  const dragHandlers = {
    onPointerDown: onDragStart,
    onPointerMove: onDragMove,
    onPointerUp: onDragEnd,
    onPointerCancel: onDragEnd,
  };

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    const selector =
      'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),' +
      'textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
    const focusables = () =>
      Array.from(panel.querySelectorAll<HTMLElement>(selector)).filter(
        (n) => n.offsetWidth > 0 || n.offsetHeight > 0,
      );

    const restoreTo = document.activeElement as HTMLElement | null;
    const raf = requestAnimationFrame(() => {
      const items = focusables();
      const firstField = panel.querySelector<HTMLElement>(
        "input:not([disabled]), textarea:not([disabled]), select:not([disabled])",
      );
      (firstField ?? items.find((n) => !n.hasAttribute("data-sheet-close")))?.focus();
    });

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const i = items.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey
        ? items[i <= 0 ? items.length - 1 : i - 1]
        : items[i === items.length - 1 ? 0 : i + 1];
      e.preventDefault();
      next?.focus();
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKeyDown);
      restoreTo?.focus?.();
    };
  }, []);

  if (typeof document === "undefined") return null;

  const dragY = drag ? Math.max(0, drag.y) : 0;
  const scrimFade = drag && drag.y > 0 ? Math.max(0, 1 - drag.y / 320) : 1;

  return createPortal(
    <SheetDeferredClose.Provider value={startClose}>
      <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={title}>
        <div
          className={cn(
            "absolute inset-0 bg-scrim backdrop-blur-[6px]",
            drag !== null ? "" : closing ? "animate-fade-out" : "animate-fade-in",
          )}
          style={drag ? { opacity: scrimFade } : undefined}
          onClick={startClose}
        />

        <div
          className="absolute inset-0 flex items-end justify-center sm:items-center sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) startClose();
          }}
        >
          <div
            ref={panelRef}
            className={cn(
              "relative flex w-full flex-col overflow-hidden",
              drag === null &&
                (closing ? "animate-sheet-down sm:animate-scale-out" : "animate-sheet-up sm:animate-scale-in"),
              "rounded-t-2xl border border-border bg-card",
              "shadow-[var(--shadow-sheet)]",
              "sm:rounded-xl sm:shadow-[var(--shadow-pop)]",
              width === "lg" ? "sm:max-w-[560px]" : "sm:max-w-[420px]",
            )}
            style={{
              maxHeight: "92dvh",
              height: isPhone ? (tall ? "92dvh" : "auto") : undefined,
              ...(drag
                ? {
                    transform: `translateY(${dragY}px)`,
                    transition: drag.releasing
                      ? "height 300ms cubic-bezier(0.32, 0, 0.67, 0), transform 300ms cubic-bezier(0.32, 0, 0.67, 0)"
                      : "transform 0ms",
                    willChange: "transform",
                  }
                : {
                    transition:
                      "height 300ms cubic-bezier(0.32, 0.72, 0, 1), transform 300ms cubic-bezier(0.32, 0.72, 0, 1)",
                  }),
            }}
          >
            <div
              className="flex shrink-0 touch-none select-none justify-center pt-3 pb-1 sm:hidden"
              {...dragHandlers}
              aria-hidden
            >
              <span className="h-1 w-9 rounded-full bg-border-strong" />
            </div>

            {title || description ? (
              <div
                className="relative flex shrink-0 touch-none select-none items-start gap-2 px-4 pt-2 pb-5 sm:px-5 sm:pt-7"
                {...dragHandlers}
              >
                {icon ? <span className="shrink-0">{icon}</span> : null}
                <div className="min-w-0 flex-1">
                  {title ? <h2 className="hig-title2 text-balance">{title}</h2> : null}
                  {description ? (
                    <p className="mt-1.5 max-w-[44ch] text-[15px] leading-relaxed text-muted">{description}</p>
                  ) : null}
                </div>
                <button
                  type="button"
                  data-sheet-close
                  onClick={startClose}
                  aria-label="Close"
                  className="relative -mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-muted outline-none transition-colors hover:bg-surface-2 hover:text-fg after:absolute after:-inset-1 after:content-['']"
                >
                  <X className="size-[19px]" strokeWidth={2} />
                </button>
              </div>
            ) : (
              <div className="relative shrink-0 touch-none sm:hidden" {...dragHandlers} aria-hidden>
                <div className="h-4 w-full" />
              </div>
            )}

            {children ? (
              <div
                ref={bodyRef}
                className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pb-2 sm:px-5"
              >
                {children}
              </div>
            ) : null}

            {footer ? (
              <div className="relative shrink-0 border-t border-divider bg-card px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] pt-4 sm:px-5">
                {footer}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </SheetDeferredClose.Provider>,
    document.body,
  );
}

/** A choice made inside a sheet. */
export function SheetOption({
  children,
  selected,
  onClick,
  description,
}: {
  children: ReactNode;
  selected: boolean;
  onClick: () => void;
  description?: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={() => {
        haptic("selection");
        onClick();
      }}
      className="group flex min-h-[48px] w-full items-center gap-4 px-4 py-4 text-left outline-none transition-colors hover:bg-hover active:bg-field-focus sm:px-5"
    >
      <span className="min-w-0 flex-1">
        <span
          className={cn("block text-body leading-[1.35] font-medium", selected ? "text-fg" : "text-text-2")}
        >
          {children}
        </span>
        {description ? (
          <span className="mt-[3px] block max-w-[56ch] text-subhead leading-[1.45] text-text-3">{description}</span>
        ) : null}
      </span>
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-150",
          selected ? "border-ig" : "border-track group-hover:border-text-4",
        )}
      >
        <span
          className={cn(
            "size-2.5 rounded-full bg-ig transition-transform duration-150",
            selected ? "scale-100" : "scale-0",
          )}
        />
      </span>
    </button>
  );
}

/** The two buttons at the bottom of a sheet: the quiet way out on the left,
 *  the decision on the right. */
export function SheetActions({
  onCancel,
  onConfirm,
  confirmLabel = "Save",
  cancelLabel = "Cancel",
  confirmVariant = "primary",
  disabled,
  loading,
}: {
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
}) {
  const deferredClose = useContext(SheetDeferredClose);
  return (
    <div className="sheet-actions">
      <button
        type="button"
        onClick={() => (deferredClose ? deferredClose() : onCancel())}
        className="sheet-pill sheet-pill-cancel"
      >
        {cancelLabel}
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn("sheet-pill", confirmVariant === "danger" ? "sheet-pill-danger" : "sheet-pill-confirm")}
      >
        {loading ? <Spinner size={16} /> : null}
        {confirmLabel}
      </button>
    </div>
  );
}

/**
 * Escape-to-close plus scroll lock, for overlays built by hand. `Sheet`
 * composes this internally; the lock is reference-counted and lives on
 * <html> so stacked overlays can close in any order.
 */
let overlaysOpen = 0;

function lockPageScroll() {
  const root = document.documentElement;
  if (overlaysOpen++ === 0) root.setAttribute("data-scroll-lock", "1");
  return () => {
    overlaysOpen = Math.max(0, overlaysOpen - 1);
    if (!overlaysOpen) root.removeAttribute("data-scroll-lock");
  };
}

export function useOverlay(onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const unlock = lockPageScroll();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      closeRef.current();
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      unlock();
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);
}

/** Runs a save handler at most once at a time. Stale calls are dropped. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);

  const run = useCallback(async (fn: () => void | Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    try {
      await fn();
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }, []);

  return { pending, run };
}

/* ── Theme control ───────────────────────────────────────────────────── */

/** The one theme-control size the fleet ships: a quiet 44px circle. */
export const TIRBEO_THEME_CONTROL_SIZE = 44;

export function ThemeControl({
  label,
  icon,
  onClick,
  size = TIRBEO_THEME_CONTROL_SIZE,
}: {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  size?: number;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        haptic("light");
        onClick();
      }}
      aria-label={label}
      title={label}
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full text-muted outline-none transition-colors hover:bg-hover hover:text-fg active:bg-field-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {icon}
    </button>
  );
}

/* ── Chrome ──────────────────────────────────────────────────────────── */

const SITE = "https://tirbeo.com";

const FOOTER_LINKS = [
  { href: `${SITE}/privacy`, label: "Privacy" },
  { href: `${SITE}/terms`, label: "Terms" },
  { href: `${SITE}/accessibility`, label: "Accessibility" },
  { href: `${SITE}/contact`, label: "Contact" },
];

/** The shared header: 64px sticky bar, wordmark left, one control right. */
export function SiteHeader({ themeControl }: { themeControl?: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`site-header${scrolled ? " is-scrolled" : ""}`}>
      <div className="site-header-inner">
        <a href={SITE} className="site-brand" aria-label="Tirbeo home">
          Tirbeo
        </a>
        <nav className="site-nav" aria-label="Page">
          {themeControl}
        </nav>
      </div>
    </header>
  );
}

/** The Tirbeo page shell: shared header, a scrollable main column, and the
 *  shared footer — one chrome for every signed-out screen in every app. */
export function TirbeoShell({
  children,
  themeControl,
  className = "login-page oauth-handoff",
  mainClassName = "oauth-handoff-body",
}: {
  children: ReactNode;
  themeControl?: ReactNode;
  className?: string;
  mainClassName?: string;
}) {
  return (
    <div className={className}>
      <SiteHeader themeControl={themeControl} />
      <main className={mainClassName}>{children}</main>
      <SiteFooter />
    </div>
  );
}

/** The shared footer: copyright left, the four policy links right. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <p>&copy; {new Date().getFullYear()} Tirbeo</p>
        <nav aria-label="Footer" className="site-footer-links">
          {FOOTER_LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
