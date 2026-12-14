"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, KeyboardEventHandler, ReactNode } from "react";
import { CircleAlert, CircleCheck, Eye, EyeOff, X } from "./react";
import { cn, type FieldStatus, type TirbeoSize } from "./core";
import { useDebouncedValue } from "./hooks";
import {
  getPasswordStrength,
  validateEmail,
  validateName,
  validateOtp,
  validatePassword,
  validatePhone,
  validateUrl,
  validateUsername,
  type ExistsAdapter,
  type ExistsMode,
} from "./validation";

export type TirbeoFieldType =
  | "text"
  | "name"
  | "username"
  | "email"
  | "password"
  | "tel"
  | "url"
  | "number"
  | "search"
  | "otp";

type FieldSize = Exclude<TirbeoSize, "xl">;

export interface TirbeoInputProps {
  type?: TirbeoFieldType;
  label?: string;
  hint?: string;
  error?: string;
  success?: string;
  status?: FieldStatus;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  name?: string;
  id?: string;
  className?: string;
  style?: CSSProperties;
  fullWidth?: boolean;
  size?: FieldSize;
  leadingIcon?: ReactNode;
  trailing?: ReactNode;
  maxLength?: number;
  minLength?: number;
  showValidation?: boolean;
  validate?: (value: string) => string | undefined;
  checkExists?: boolean;
  existsMode?: ExistsMode;
  existsAdapter?: ExistsAdapter;
  debounce?: number;
  showPasswordToggle?: boolean;
  passwordStrength?: boolean;
  autoComplete?: string;
  min?: number;
  max?: number;
  step?: number;
  otpLength?: number;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  "aria-label"?: string;
}

const HEIGHT: Record<FieldSize, number> = { xs: 36, sm: 40, md: 44, lg: 48 };

const NATIVE_TYPE: Record<TirbeoFieldType, string> = {
  text: "text",
  name: "text",
  username: "text",
  email: "email",
  password: "password",
  tel: "tel",
  url: "url",
  number: "number",
  search: "search",
  otp: "text",
};

const AUTOCOMPLETE: Record<TirbeoFieldType, string> = {
  text: "off",
  name: "name",
  username: "username",
  email: "email",
  password: "new-password",
  tel: "tel",
  url: "url",
  number: "off",
  search: "off",
  otp: "one-time-code",
};

const INPUT_MODE: Partial<Record<TirbeoFieldType, React.HTMLAttributes<HTMLInputElement>["inputMode"]>> = {
  email: "email",
  tel: "tel",
  url: "url",
  number: "numeric",
  search: "search",
  otp: "numeric",
};

const INPUT_PATTERN: Partial<Record<TirbeoFieldType, string>> = {
  otp: "[0-9]*",
  tel: "[+0-9\\s().-]*",
};

function validateByType(
  type: TirbeoFieldType,
  value: string,
  opts: { minLength?: number; maxLength?: number; otpLength?: number },
): string | undefined {
  switch (type) {
    case "email":
      return validateEmail(value);
    case "username":
      return validateUsername(value, { minLength: opts.minLength, maxLength: opts.maxLength });
    case "password":
      return validatePassword(value, opts.minLength ?? 8);
    case "name":
      return validateName(value);
    case "tel":
      return validatePhone(value);
    case "url":
      return validateUrl(value);
    case "otp":
      return validateOtp(value, opts.otpLength ?? 6);
    default:
      return undefined;
  }
}

function defaultResultMessage(mode: ExistsMode, type: TirbeoFieldType, ok: boolean): string | undefined {
  if (mode === "login") return ok ? "Recognized" : "We couldn’t find an account with those details";
  if (type === "username") return ok ? "Username is available" : "That username is taken";
  if (type === "email") return ok ? "Email is available" : "That email is already registered";
  return ok ? "Available" : "Already registered";
}

export function TirbeoInput({
  type = "text",
  label,
  hint,
  error,
  success,
  status,
  value,
  defaultValue,
  onChange,
  onBlur,
  onFocus,
  required,
  disabled,
  readOnly,
  placeholder,
  name,
  id,
  className,
  style,
  fullWidth = true,
  size = "md",
  leadingIcon,
  trailing,
  maxLength,
  minLength,
  showValidation = true,
  validate,
  checkExists,
  existsMode = "signup",
  existsAdapter,
  debounce = 500,
  showPasswordToggle,
  passwordStrength,
  autoComplete,
  min,
  max,
  step,
  otpLength,
  onKeyDown,
  "aria-label": ariaLabel,
}: TirbeoInputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const messageId = `${fieldId}-message`;

  const controlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue ?? "");
  const current = controlled ? value : internal;

  const [touched, setTouched] = useState(false);
  const [visible, setVisible] = useState(false);
  const [remote, setRemote] = useState<{ state: "idle" | "validating" | "ok" | "bad"; message?: string }>({
    state: "idle",
  });

  const debounced = useDebouncedValue(current, debounce);
  const requestId = useRef(0);

  const setCurrent = (next: string) => {
    if (!controlled) setInternal(next);
    onChange?.(next);
  };

  const syncError =
    validateByType(type, current, { minLength, maxLength, otpLength }) ?? validate?.(current);

  useEffect(() => {
    if (!checkExists || !existsAdapter) {
      setRemote((prev) => (prev.state === "idle" && !prev.message ? prev : { state: "idle" }));
      return;
    }
    const candidate = debounced.trim();
    if (!candidate || syncError) {
      setRemote((prev) => (prev.state === "idle" && !prev.message ? prev : { state: "idle" }));
      return;
    }
    const id = ++requestId.current;
    let cancelled = false;
    setRemote({ state: "validating" });
    existsAdapter(candidate, existsMode)
      .then((result) => {
        if (cancelled || id !== requestId.current) return;
        const good = existsMode === "login" ? result.exists : !result.exists;
        setRemote({ state: good ? "ok" : "bad", message: result.message });
      })
      .catch(() => {
        if (cancelled || id !== requestId.current) return;
        setRemote({ state: "idle" });
      });
    return () => {
      cancelled = true;
    };
  }, [debounced, checkExists, existsAdapter, existsMode, syncError]);

  const localError = showValidation && touched ? syncError : undefined;
  const remoteError =
    remote.state === "bad"
      ? remote.message ?? defaultResultMessage(existsMode, type, false)
      : undefined;
  const effectiveError = error ?? localError ?? remoteError;
  const effectiveSuccess =
    success ??
    (remote.state === "ok" ? remote.message ?? defaultResultMessage(existsMode, type, true) : undefined);
  const effectiveStatus: FieldStatus =
    status ??
    (effectiveError
      ? "error"
      : remote.state === "validating"
        ? "validating"
        : effectiveSuccess
          ? "success"
          : "idle");
  const message = effectiveError ?? effectiveSuccess ?? hint;

  const isPassword = type === "password";
  const strength = isPassword && passwordStrength && current ? getPasswordStrength(current) : null;

  const showToggle = isPassword && showPasswordToggle !== false;
  const hasTrailing = Boolean(trailing) || showToggle || effectiveStatus !== "idle" || (type === "search" && current);
  const inputType = isPassword && visible ? "text" : NATIVE_TYPE[type];

  const height = HEIGHT[size];
  const leftPad = leadingIcon ? 40 : undefined;
  const rightPad = hasTrailing ? 44 : undefined;

  const statusIcon = (() => {
    if (effectiveStatus === "validating") {
      return (
        <span
          aria-hidden
          className="animate-spin"
          style={{
            display: "inline-block",
            width: 14,
            height: 14,
            borderRadius: "50%",
            border: "2px solid var(--border-strong)",
            borderTopColor: "var(--accent)",
          }}
        />
      );
    }
    if (effectiveStatus === "error") {
      return <CircleAlert className="size-4" style={{ color: "var(--danger)" }} label="Error" />;
    }
    if (effectiveStatus === "success") {
      return <CircleCheck className="size-4" style={{ color: "var(--success)" }} label="Valid" />;
    }
    return null;
  })();

  return (
    <div className={cn("tirbeo-field", fullWidth && "w-full")} style={style}>
      {label ? (
        <label htmlFor={fieldId} className="tb-label">
          {label}
          {required ? <span aria-hidden> *</span> : null}
        </label>
      ) : null}
      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
        {leadingIcon ? (
          <span
            aria-hidden
            style={{
              position: "absolute",
              left: 12,
              top: "50%",
              transform: "translateY(-50%)",
              display: "inline-flex",
              color: "var(--muted)",
              pointerEvents: "none",
            }}
          >
            {leadingIcon}
          </span>
        ) : null}
        <input
          id={fieldId}
          name={name}
          type={inputType}
          inputMode={INPUT_MODE[type]}
          pattern={INPUT_PATTERN[type]}
          autoComplete={autoComplete ?? AUTOCOMPLETE[type]}
          autoCapitalize={type === "name" ? "words" : "none"}
          spellCheck={type === "text" || type === "name" ? true : false}
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          onBlur={() => {
            setTouched(true);
            onBlur?.();
          }}
          onFocus={onFocus}
          onKeyDown={onKeyDown}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={placeholder}
          maxLength={maxLength ?? (type === "otp" ? otpLength : undefined)}
          min={min}
          max={max}
          step={step}
          aria-label={ariaLabel}
          aria-invalid={effectiveError ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={cn("tb-control", effectiveStatus === "success" && "is-valid", className)}
          style={{ height, paddingLeft: leftPad, paddingRight: rightPad }}
        />
        <div
          style={{
            position: "absolute",
            right: 10,
            top: "50%",
            transform: "translateY(-50%)",
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          {statusIcon}
          {type === "search" && current ? (
            <button
              type="button"
              aria-label="Clear"
              onClick={() => setCurrent("")}
              style={{
                display: "inline-flex",
                border: 0,
                background: "transparent",
                color: "var(--muted)",
                cursor: "pointer",
                padding: 2,
              }}
            >
              <X className="size-4" />
            </button>
          ) : null}
          {showToggle ? (
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              aria-pressed={visible}
              onClick={() => setVisible((v) => !v)}
              style={{
                display: "inline-flex",
                border: 0,
                background: "transparent",
                color: "var(--muted)",
                cursor: "pointer",
                padding: 2,
              }}
            >
              {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          ) : null}
          {trailing}
        </div>
      </div>
      {message ? (
        <p
          id={messageId}
          role={effectiveError ? "alert" : undefined}
          className={cn("tb-hint", effectiveError && "tb-error")}
          style={effectiveSuccess && !effectiveError ? { color: "var(--success)" } : undefined}
        >
          {message}
        </p>
      ) : null}
      {strength ? (
        <div style={{ marginTop: 8 }}>
          <div style={{ display: "flex", gap: 4 }}>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                style={{
                  height: 4,
                  flex: 1,
                  borderRadius: 999,
                  background:
                    i < strength.score
                      ? strength.score <= 1
                        ? "var(--danger)"
                        : strength.score === 2
                          ? "var(--warn)"
                          : strength.score === 3
                            ? "var(--accent)"
                            : "var(--success)"
                      : "var(--track)",
                  transition: "background-color 150ms ease",
                }}
              />
            ))}
          </div>
          <p className="tb-hint" style={{ color: "var(--muted)" }}>
            {strength.label}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export interface TirbeoTextareaProps {
  label?: string;
  hint?: string;
  error?: string;
  success?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  name?: string;
  id?: string;
  className?: string;
  style?: CSSProperties;
  fullWidth?: boolean;
  maxLength?: number;
  showCount?: boolean;
  autoResize?: boolean;
  rows?: number;
  minLength?: number;
  showValidation?: boolean;
}

export function TirbeoTextarea({
  label,
  hint,
  error,
  success,
  value,
  defaultValue,
  onChange,
  onBlur,
  required,
  disabled,
  readOnly,
  placeholder,
  name,
  id,
  className,
  style,
  fullWidth = true,
  maxLength,
  showCount,
  autoResize,
  rows = 4,
  minLength,
  showValidation = true,
}: TirbeoTextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const messageId = `${fieldId}-message`;

  const controlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue ?? "");
  const current = controlled ? value : internal;
  const [touched, setTouched] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  const setCurrent = (next: string) => {
    if (!controlled) setInternal(next);
    onChange?.(next);
  };

  useEffect(() => {
    if (!autoResize || !ref.current) return;
    const el = ref.current;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [current, autoResize]);

  const localError =
    showValidation && touched && required && !current.trim()
      ? "This field is required"
      : showValidation && touched && minLength && current.length > 0 && current.length < minLength
        ? `Use at least ${minLength} characters`
        : undefined;
  const effectiveError = error ?? localError;
  const message = effectiveError ?? success ?? hint;

  return (
    <div className={cn("tirbeo-field", fullWidth && "w-full")} style={style}>
      {label ? (
        <label htmlFor={fieldId} className="tb-label">
          {label}
          {required ? <span aria-hidden> *</span> : null}
        </label>
      ) : null}
      <textarea
        ref={ref}
        id={fieldId}
        name={name}
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        onBlur={() => {
          setTouched(true);
          onBlur?.();
        }}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        placeholder={placeholder}
        maxLength={maxLength}
        rows={rows}
        aria-invalid={effectiveError ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(
          "tb-control tb-control--textarea",
          effectiveError ? "is-invalid" : success ? "is-valid" : undefined,
          className,
        )}
        style={{ resize: autoResize ? "none" : undefined }}
      />
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        {message ? (
          <p
            id={messageId}
            role={effectiveError ? "alert" : undefined}
            className={cn("tb-hint", effectiveError && "tb-error")}
            style={success && !effectiveError ? { color: "var(--success)" } : undefined}
          >
            {message}
          </p>
        ) : (
          <span />
        )}
        {showCount && maxLength ? (
          <p className="tb-hint" style={{ color: "var(--muted)" }}>
            {current.length}/{maxLength}
          </p>
        ) : null}
      </div>
    </div>
  );
}

type WrapperProps = Omit<TirbeoInputProps, "type">;

export function TirbeoEmail(props: WrapperProps) {
  return <TirbeoInput {...props} type="email" autoComplete={props.autoComplete ?? "email"} />;
}

export function TirbeoPassword(props: WrapperProps) {
  return (
    <TirbeoInput
      {...props}
      type="password"
      autoComplete={props.autoComplete ?? "new-password"}
      showPasswordToggle={props.showPasswordToggle ?? true}
      passwordStrength={props.passwordStrength ?? true}
    />
  );
}

export function TirbeoUsername(props: WrapperProps) {
  return <TirbeoInput {...props} type="username" checkExists={props.checkExists ?? true} />;
}

export function TirbeoName(props: WrapperProps) {
  return <TirbeoInput {...props} type="name" autoComplete={props.autoComplete ?? "name"} />;
}

export function TirbeoPhone(props: WrapperProps) {
  return <TirbeoInput {...props} type="tel" autoComplete={props.autoComplete ?? "tel"} />;
}

export function TirbeoOtp(props: WrapperProps) {
  return <TirbeoInput {...props} type="otp" autoComplete={props.autoComplete ?? "one-time-code"} />;
}

export interface TirbeoOTPInputProps extends Partial<TirbeoInputProps> {
  value?: string;
  onChange?: (value: string) => void;
  length?: number;
  autoFocus?: boolean;
  autoSubmit?: boolean;
}

export function TirbeoOTPInput({ value, onChange, length = 6, autoFocus = false, autoSubmit = false, ...rest }: TirbeoOTPInputProps) {
  const current = value ?? '';
  const chars = Array.from({ length }, (_, i) => current[i] ?? '');
  const setChar = (i: number, ch: string) => {
    const next = chars.map((c, idx) => (idx === i ? ch : c)).join('');
    onChange?.(next);
  };
  const setAll = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, length);
    onChange?.(clean);
  };
  const digits = current.replace(/\D/g, '').slice(0, length);
  const handleInput = (event: React.FormEvent<HTMLInputElement>) => {
    const el = event.currentTarget;
    const digitsSoFar = el.value.replace(/\D/g, '').slice(0, length);
    setAll(digitsSoFar);
    if (autoSubmit && digitsSoFar.length >= length) onChange?.(digitsSoFar);
  };
  return (
    <div className="tirbeo-field w-full">
      {rest.label ? <label htmlFor={`tirbeo-otp-${length}`} className="tb-label">{rest.label}</label> : null}
      <div style={{ display: 'flex', gap: 8 }}>
        {Array.from({ length }, (_, i) => (
          <input
            key={i}
            id={`tirbeo-otp-${i}`}
            className="tb-control"
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            value={chars[i] ?? ''}
            onChange={(e) => setChar(i, e.target.value.replace(/\D/g, '').slice(-1))}
            style={{ width: 44, textAlign: 'center', height: 48 }}
          />
        ))}
      </div>
      <input
        id={rest.id}
        name={rest.name}
        type="text"
        className={rest.className}
        value={digits}
        onChange={handleInput}
        style={{ display: 'none' }}
        tabIndex={-1}
        aria-hidden
        readOnly
        disabled={rest.disabled}
      />
    </div>
  );
}

export interface TirbeoPhoneInputProps extends Partial<TirbeoInputProps> {
  defaultCountry?: string;
  format?: boolean;
  value?: string;
  onChange?: (value: string) => void;
}

export function TirbeoPhoneInput({ defaultCountry, format, value, onChange, ...rest }: TirbeoPhoneInputProps) {
  const current = value ?? '';
  const country = defaultCountry ?? 'US';
  const dial = country === 'US' ? '1' : '44';
  const digits = current.replace(/\D/g, '');
  const masked = format ? `${dial} ${digits}`.replace(/(.{6}).*/, '$1') : current;
  const inputProps: Record<string, unknown> = {
    ...rest,
    type: 'tel',
    placeholder: rest.placeholder ?? `+1 ${dial} ...`,
    value: masked,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange?.(e.target.value),
  };
  const { type, ...inputRest } = inputProps;
  return (
    <input
      {...(inputRest as React.InputHTMLAttributes<HTMLInputElement>)}
      className={rest.className}
      style={{ height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14, width: rest.fullWidth === false ? '100%' : '100%' }}
    />
  );
}

export interface TirbeoSearchInputProps {
  value: string;
  onChange: (v: string) => void;
  suggestions?: string[];
  debounce?: number;
  placeholder?: string;
  label?: string;
}

export function TirbeoSearchInput({ value, onChange, suggestions = [], debounce = 200, placeholder = 'Search…', label }: TirbeoSearchInputProps) {
  const [query, setQuery] = useState(value);
  const debouncedQuery = useDebouncedValue(query, debounce);
  useEffect(() => { setQuery(value); }, [value]);
  const lower = debouncedQuery.trim().toLowerCase();
  const matches: string[] = [];
  for (const s of suggestions) {
    const sl = s.toLowerCase();
    if (lower && sl.includes(lower) && !matches.includes(s)) matches.push(s);
    if (matches.length >= 6) break;
  }
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const inputStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14, width: '100%' };
  const listStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 2, border: '1px solid var(--border)', borderRadius: 12, background: 'var(--surface-2)', padding: 6, maxHeight: 220, overflowY: 'auto' };
  const itemStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 10, border: 0, background: 'transparent', color: 'var(--fg)', cursor: 'pointer', textAlign: 'left', fontSize: 14 };
  const clearStyle: React.CSSProperties = { border: 0, background: 'transparent', padding: 4, cursor: 'pointer', color: 'var(--muted)', display: 'inline-flex' };
  return (
    <div className="tirbeo-field w-full" style={style}>
      {label ? <div className="tb-label">{label}</div> : null}
      <div style={{ position: 'relative' }}>
        <SearchIcon />
        <input className="tb-control" style={{ ...inputStyle, paddingLeft: 36 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} />
        {query ? <button type="button" style={clearStyle} onClick={() => { setQuery(''); onChange(''); }} aria-label="Clear"><X className="size-4" /></button> : null}
      </div>
      {matches.length ? (
        <div style={listStyle}>
          {matches.map((m) => (
            <button key={m} type="button" style={itemStyle} onClick={() => { setQuery(m); onChange(m); }}>{m}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function SearchIcon() {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--muted)" strokeWidth="2" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%))' }}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>;
}

export interface TirbeoNumberInputProps {
  value: string;
  onChange: (v: string) => void;
  min?: number;
  max?: number;
  step?: number;
}

export function TirbeoNumberInput({ value, onChange, min = 0, max, step = 1 }: TirbeoNumberInputProps) {
  const num = Number(value) || 0;
  const clamp = (n: number) => {
    let next = n;
    if (min !== undefined) next = Math.max(min, next);
    if (max !== undefined) next = Math.min(max, next);
    return next;
  };
  const dec = () => onChange(String(clamp(num - (step || 1))));
  const inc = () => onChange(String(clamp(num + (step || 1))));
  const style: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8 };
  const inputStyle: React.CSSProperties = { flex: 1, height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 };
  const btnStyle: React.CSSProperties = { width: 40, height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--fg)', fontSize: 18, cursor: 'pointer' };
  const err = max !== undefined && num > max ? `Must be ${max} or less` : min !== undefined && num < min ? `Must be ${min} or more` : undefined;
  return (
    <div className="tirbeo-field w-full" style={style}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button type="button" style={btnStyle} onClick={dec} aria-label="Decrease">−</button>
        <input className="tb-control" style={inputStyle} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.-]/g, ''))} />
        <button type="button" style={btnStyle} onClick={inc} aria-label="Increase">+</button>
      </div>
      {err ? <p className="tb-hint tb-error">{err}</p> : null}
    </div>
  );
}

export interface TirbeoURLInputProps {
  value: string;
  onChange: (v: string) => void;
  validateURL?: (v: string) => string | undefined;
}

export function TirbeoURLInput({ value, onChange, validateURL }: TirbeoURLInputProps) {
  const [error, setError] = useState<string | undefined>(undefined);
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const inputStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 };
  const validate = (v: string) => {
    const custom = validateURL ? validateURL(v) : undefined;
    const local = !v ? undefined : /^https?:\/\/.+/i.test(v) ? undefined : 'Enter a valid URL starting with http:// or https://';
    setError(custom ?? local);
    return custom ?? local;
  };
  const handleChange = (v: string) => { onChange(v); validate(v); };
  void validate;
  const err = error;
  const handleBlur = () => validate(value);
  return (
    <div className="tirbeo-field w-full" style={style}>
      <input className="tb-control" style={inputStyle} value={value} onChange={(e) => handleChange(e.target.value)} onBlur={handleBlur} placeholder="https://example.com" />
      {err ? <p className="tb-hint tb-error">{err}</p> : null}
    </div>
  );
}

export interface TirbeoTagsInputProps {
  value: string[];
  onChange: (v: string[]) => void;
  maxTags?: number;
  allowDuplicates?: boolean;
}

export function TirbeoTagsInput({ value, onChange, maxTags, allowDuplicates = true }: TirbeoTagsInputProps) {
  const [draft, setDraft] = useState('');
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const inputStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 };
  const tagStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, padding: '0 6px 0 10px', borderRadius: 999, background: 'var(--accent-soft)', color: 'var(--accent)', fontSize: 13, fontWeight: 600 };
  const removeStyle: React.CSSProperties = { border: 0, background: 'transparent', padding: 2, cursor: 'pointer', color: 'var(--accent)', display: 'inline-flex' };
  const add = () => {
    const next = draft.trim();
    if (!next) return;
    if (maxTags && value.length >= maxTags) return;
    if (!allowDuplicates && value.includes(next)) return;
    onChange([...value, next]);
    setDraft('');
  };
  return (
    <div className="tirbeo-field w-full" style={style}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input className="tb-control" style={{ ...inputStyle, flex: 1 }} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} placeholder="Add tag" />
        <button type="button" onClick={add} style={{ height: 44, padding: '0 16px', borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 600, cursor: 'pointer' }}>Add</button>
      </div>
      {value.length ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{value.map((t) => <span key={t} style={tagStyle}>{t}<button type="button" style={removeStyle} onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove ${t}`}><X className="size-3" /></button></span>)}</div> : null}
    </div>
  );
}

export interface TirbeoCurrencyInputProps {
  value: string;
  onChange: (v: string) => void;
  currency?: string;
  locale?: string;
}

export function TirbeoCurrencyInput({ value, onChange, currency = 'USD', locale = 'en-US' }: TirbeoCurrencyInputProps) {
  const style: React.CSSProperties = { display: 'flex', gap: 8 };
  const inputStyle: React.CSSProperties = { flex: 1, height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 };
  const prefixStyle: React.CSSProperties = { position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)', fontSize: 14 };
  const wrapStyle: React.CSSProperties = { position: 'relative' };
  const err = !value ? 'Required' : isNaN(Number(value)) ? 'Invalid amount' : undefined;
  return (
    <div className="tirbeo-field w-full" style={style}>
      <div style={wrapStyle}>
        <span style={prefixStyle}>{currency}</span>
        <input className="tb-control" style={{ ...inputStyle, paddingLeft: 34 }} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))} />
      </div>
      {err ? <p className="tb-hint tb-error">{err}</p> : null}
    </div>
  );
}

export interface TirbeoFileUploadProps {
  accept?: string;
  maxSize?: number;
  multiple?: boolean;
  onChange?: (files: File[]) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
  label?: string;
}

export function TirbeoFileUpload({ accept, maxSize, multiple = false, onChange, onError, disabled = false, label = 'Upload file' }: TirbeoFileUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const acceptValue = accept ?? 'application/*';
  const maxBytes = maxSize ?? 10 * 1024 * 1024;
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const dropStyle: React.CSSProperties = { border: '1.5px dashed var(--border-strong)', borderRadius: 16, background: 'var(--surface)', padding: '28px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13, cursor: disabled ? 'not-allowed' : 'pointer' };
  const busyStyle: React.CSSProperties = { position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12, fontWeight: 600 };
  const panelStyle: React.CSSProperties = { position: 'relative', ...dropStyle };
  const handle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    if (maxSize && files.some((f) => f.size > maxBytes)) { onError?.('File too large'); return; }
    setBusy(true);
    onChange?.(files.slice(0, multiple ? undefined : 1));
    setBusy(false);
  };
  const handlePick = (e: React.MouseEvent) => { if (disabled) return; e.stopPropagation(); inputRef.current?.click(); };
  return (
    <div className="tirbeo-field w-full" style={style}>
      <div style={panelStyle} onClick={handlePick}>
        <input ref={inputRef} type="file" accept={acceptValue} multiple={multiple} hidden onChange={handle} disabled={disabled} />
        <span style={{ fontSize: 20 }}>📎</span>
        <span>{label}</span>
        <span style={{ fontSize: 12 }}>{maxSize ? `${Math.round(maxSize / 1024 / 1024)}MB max` : 'Any size'}</span>
        {busy ? <span style={busyStyle}>Uploading…</span> : null}
      </div>
    </div>
  );
}


export interface TirbeoDatePickerProps {
  value?: string;
  onChange?: (v: string) => void;
  minDate?: string;
  maxDate?: string;
  format?: string;
}

export function TirbeoDatePicker({ value, onChange, minDate, maxDate, format }: TirbeoDatePickerProps) {
  const inputStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14, width: '100%' };
  const display = value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '';
  const err = minDate && value && value < minDate ? 'Date before min' : maxDate && value && value > maxDate ? 'Date after max' : undefined;
  return (
    <div className="tirbeo-field w-full">
      <label className="tb-label">Date</label>
      <input type="date" className="tb-control" value={value} min={minDate} max={maxDate} onChange={(e) => onChange?.(e.target.value)} style={inputStyle} />
      {display ? <p className="tb-hint">{display}</p> : null}
      {err ? <p className="tb-hint tb-error">{err}</p> : null}
    </div>
  );
}

export interface TirbeoColorPickerProps {
  value?: string;
  onChange?: (v: string) => void;
  format?: string;
  presets?: string[];
}

export function TirbeoColorPicker({ value, onChange, format, presets = ['#000000', '#FFFFFF', '#FF4D5B', '#22C55E', '#F5A524', '#3B82F6', '#8B5CF6', '#EC4899'] }: TirbeoColorPickerProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const swatchStyle = (c: string, selected: boolean): React.CSSProperties => ({ width: 40, height: 40, borderRadius: 12, border: selected ? '2px solid var(--accent)' : '1px solid var(--border)', background: c, cursor: 'pointer' });
  const hex = value ?? '#000000';
  const normalized = format === 'short' ? hex.toLowerCase() : hex.toLowerCase();
  const displayHex = normalized.length === 7 && normalized[0] === '#' ? normalized : `#${normalized}`;
  const err = !displayHex ? 'Pick a color' : null;
  return (
    <div className="tirbeo-field w-full" style={style}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input type="color" value={displayHex} onChange={(e) => onChange?.(e.target.value)} style={{ width: 48, height: 40, border: '1px solid var(--border)', borderRadius: 12, background: 'transparent', padding: 0, cursor: 'pointer' }} aria-label="Pick color" />
        <input className="tb-control" style={{ flex: 1, height: 40, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 }} value={displayHex} onChange={(e) => onChange?.(e.target.value)} />
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {presets.map((p) => <button key={p} type="button" style={swatchStyle(p, displayHex.toLowerCase() === p)} onClick={() => onChange?.(p)} aria-label={`Use ${p}`} />)}
      </div>
      {err ? <p className="tb-hint tb-error">{err}</p> : null}
    </div>
  );
}

export interface TirbeoRatingInputProps {
  value: number;
  onChange: (v: number) => void;
  max?: number;
  allowHalf?: boolean;
}

export function TirbeoRatingInput({ value, onChange, max = 5, allowHalf = false }: TirbeoRatingInputProps) {
  const style: React.CSSProperties = { display: 'flex', gap: 4, alignItems: 'center' };
  const starStyle = (i: number): React.CSSProperties => {
    const active = value > 0 && value <= i;
    const half = allowHalf && value > i - 0.5 && value <= i;
    const size = 28;
    const star = (filled: boolean): React.CSSProperties => ({ fontSize: size, lineHeight: 1, color: filled || half ? 'var(--accent)' : 'var(--border-strong)', background: 'transparent', border: 0, cursor: 'pointer', padding: 2 });
    const glyph = (filled: boolean): string => (filled ? '★' : '☆');
    return { ...star(!!active || !!half), fontSize: size, lineHeight: 1, color: (!!active || !!half) ? 'var(--accent)' : 'var(--border-strong)', background: 'transparent', border: 0, cursor: 'pointer', padding: 2, filter: (!active && !!half) ? 'grayscale(0) brightness(0.85)' : undefined };
  };
  const buttons = Array.from({ length: max }, (_, i) => i + 1);
  const interactive = (i: number) => (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = (e.currentTarget as HTMLButtonElement).getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const next = allowHalf ? (i - 1) + ratio : i;
    onChange(Math.round(next * 2) / 2);
  };
  return (
    <div className="tirbeo-field w-full" style={style}>
      <div style={{ display: 'flex', gap: 2 }}>
        {buttons.map((i) => (
          <button key={i} type="button" style={starStyle(i)} onClick={interactive(i)} aria-label={`Rate ${i}`}>{value >= i ? '★' : '☆'} {i}</button>
        ))}
      </div>
      <p className="tb-hint">Rating: {value || 0} / {max}</p>
    </div>
  );
}
