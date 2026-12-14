"use client";

import React, { useEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { Check, Eye, EyeOff } from "./react";
import { animateCheck, animateSwitchKnob } from "./motion";

/** The one theme-control size the fleet ships: the quiet 44px pill the accounts
 *  header, the settings rail and the auth screens all agree on. */
export const TIRBEO_THEME_CONTROL_SIZE = 44;

/** The switch: a hairline track and a knob that springs the motion the design
 *  system owns — one physics for every switch in every Tirbeo app. */
export function TirbeoSwitch({
  on,
  onChange,
  disabled,
}: {
  on: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const trackRef = useRef<HTMLButtonElement>(null);
  const knobRef = useRef<HTMLSpanElement>(null);
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    animateSwitchKnob(knobRef.current, on, 2);
  }, [on]);

  return (
    <button
      ref={trackRef}
      type="button"
      role="switch"
      aria-checked={on}
      aria-disabled={disabled}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 " +
        (on ? "bg-accent" : "bg-track")
      }
    >
      <span
        ref={knobRef}
        className={
          "block size-6 rounded-full bg-accent-fg shadow-[0_1px_3px_rgb(0_0_0/0.35)] motion-reduce:transition-none " +
          (on ? "translate-x-[22px]" : "translate-x-[2px]")
        }
      />
    </button>
  );
}

/** The consent/option checkbox: hairline square that fills when on, tick drawn
 *  with the design system's own motion. A span (not a button) keeps the legal
 *  links inside the label — buttons may not nest. */
export function TirbeoCheckbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  children: ReactNode;
}) {
  const tickRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (checked) animateCheck(tickRef.current, true);
  }, [checked]);

  return (
    <span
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
      className="group flex w-full cursor-pointer items-start gap-3 rounded-xl text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-press"
    >
      <span
        aria-hidden
        className={
          "mt-[1px] grid size-5 shrink-0 place-items-center rounded-[5px] border border-border-strong transition-colors duration-150 " +
          (checked ? "border-accent bg-accent" : "group-hover:border-border-hover")
        }
      >
        {checked ? (
          <svg
            ref={tickRef}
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
      <span className="min-w-0 flex-1 text-subhead leading-5 text-text-2">{children}</span>
    </span>
  );
}

/** TirbeoInput — a self-contained input with built-in validation + email-exists check.
    Usage: <TirbeoInput type="email" label="Email" value={v} onChange={setV} checkExists existsMode="signup" /> */
export function TirbeoInput({
  type = 'text',
  label,
  value,
  onChange,
  error: externalError,
  onExistsChange,
  checkExists = false,
  existsMode = 'signup',
  placeholder,
  containerClassName,
  id,
  className,
  ...rest
}: {
  type?: 'text' | 'email' | 'password';
  label?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  onExistsChange?: (exists: boolean | null) => void;
  checkExists?: boolean;
  existsMode?: 'signup' | 'login';
  placeholder?: string;
  containerClassName?: string;
  id?: string;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>) {
  const autoId = React.useId();
  const fieldId = id || autoId;
  const [showPw, setShowPw] = useState(false);
  const [internalError, setInternalError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const inputType = type === 'password' ? (showPw ? 'text' : 'password') : type;

  const validate = (v: string) => {
    if (type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid email address';
    if (type === 'password' && v && v.length < 8) return 'Password must be at least 8 characters';
    return null;
  };

  const handleBlur = async () => {
    const vErr = validate(value);
    setInternalError(vErr);
    if (!vErr && type === 'email' && checkExists && value) {
      setChecking(true);
      try {
        const res = await fetch('/api/auth/email-exists', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: value }),
        });
        const data = await res.json();
        const exists = !!data?.exists;
        onExistsChange?.(exists);
        if (existsMode === 'signup' && exists) setInternalError('This email is already taken');
        if (existsMode === 'login' && !exists) setInternalError('No account found with this email');
      } catch {
        /* ignore */
      } finally {
        setChecking(false);
      }
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
    if (internalError) setInternalError(null);
  };

  const error = externalError || internalError || undefined;

  return (
    <div className={containerClassName}>
      {label ? (
        <div className="mb-1.5">
          <label htmlFor={fieldId} className="text-sm text-muted">{label}</label>
        </div>
      ) : null}
      <div className="relative">
        <input
          id={fieldId}
          type={inputType}
          value={value}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          className={
            'h-11 w-full rounded-lg border bg-field px-3 text-fg placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-accent/30 ' +
            (error ? 'border-danger' : 'border-line focus:border-accent') +
            (className ? ' ' + className : '')
          }
          {...rest}
        />
        {type === 'password' ? (
          <button
            type="button"
            onClick={() => setShowPw((s) => !s)}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-placeholder hover:text-fg"
            aria-label={showPw ? 'Hide password' : 'Show password'}
          >
            {showPw ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        ) : null}
        {checking ? (
          <span className="absolute inset-y-0 right-2 flex items-center text-xs text-placeholder">…</span>
        ) : null}
      </div>
      {error ? (
        <p id={`${fieldId}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
