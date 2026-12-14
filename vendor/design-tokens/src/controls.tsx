'use client';

import React from 'react';
import type { ReactNode } from 'react';
import { Check, CircleAlert } from './react';
import { cn, type Orientation, type TirbeoOption } from './core';

export interface TirbeoCheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  label?: string;
  description?: string;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
  name?: string;
  id?: string;
}

export function TirbeoCheckbox({ checked, indeterminate = false, label, description, disabled = false, onChange, name, id }: TirbeoCheckboxProps) {
  const state = indeterminate ? 'indeterminate' : checked ? 'checked' : 'unchecked';
  const commit = (next: boolean) => {
    if (disabled) return;
    onChange?.(next);
  };
  const boxRef = React.useRef<HTMLSpanElement | null>(null);

  React.useEffect(() => {
    const el = boxRef.current;
    if (el) el.dataset.state = state;
  }, [state]);

  const toggle = () => commit(!checked);

  const control = (
    <span
      ref={boxRef}
      data-state={state}
      onClick={toggle}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }}
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      tabIndex={disabled ? -1 : 0}
      style={{
        width: 22,
        height: 22,
        borderRadius: 7,
        border: `1.5px solid ${state === 'checked' ? 'var(--accent)' : 'var(--border-strong)'}`,
        background: state === 'checked' ? 'var(--accent)' : state === 'indeterminate' ? 'var(--accent-soft)' : 'var(--surface)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: disabled ? 'not-allowed' : 'pointer',
        flex: 'none',
      }}
    >
      {state === 'checked' ? <Check className="size-3" style={{ color: 'var(--accent-contrast)' }} /> : null}
      {state === 'indeterminate' ? <MinusIcon /> : null}
    </span>
  );

  const descriptionText = description;

  return (
    <div className="tirbeo-field" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      {control}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {label ? <label htmlFor={id} className="tb-label" style={{ margin: 0 }}>{label}</label> : <span className="tb-label" style={{ margin: 0 }}>{label}</span>}
        {descriptionText ? <span className="tb-hint" style={{ margin: 0 }}>{descriptionText}</span> : null}
      </div>
      <input type="hidden" name={name} value={checked ? 'true' : 'false'} />
    </div>
  );
}

function MinusIcon() {
  return <span style={{ width: 10, height: 2, borderRadius: 2, background: 'var(--accent-contrast)' }} />;
}

export interface TirbeoRadioGroupProps {
  options: TirbeoOption[];
  orientation?: Orientation;
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  label?: string;
}

export function TirbeoRadioGroup({ options, orientation = 'vertical', value, onChange, disabled = false, label }: TirbeoRadioGroupProps) {
  const direction = orientation === 'horizontal' ? 'row' : 'column';
  const align = orientation === 'horizontal' ? 'center' : 'flex-start';
  return (
    <div className="tirbeo-field">
      {label ? <div className="tb-label">{label}</div> : null}
      <div style={{ display: 'flex', flexDirection: direction === 'row' ? 'row' : 'column', gap: orientation === 'horizontal' ? 16 : 10, alignItems: align }}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <label key={o.value} className="tb-label" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8, cursor: disabled ? 'not-allowed' : 'pointer' }}>
              <input type="radio" name="tirbeo-radio-group" checked={selected} disabled={disabled} onChange={() => onChange?.(o.value)} style={{ accentColor: 'var(--accent)' }} />
              <span style={{ fontSize: 14, color: 'var(--fg)' }}>{o.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export interface TirbeoSwitchProps {
  checked: boolean;
  label?: string;
  description?: string;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
  id?: string;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function TirbeoSwitch({ checked, label, description, disabled = false, onChange, id, name, size = 'md' }: TirbeoSwitchProps) {
  const sizePx = size === 'lg' ? 52 : size === 'sm' ? 36 : 44;
  const knobPx = size === 'lg' ? 38 : size === 'sm' ? 26 : 32;
  const trackBg = checked ? 'var(--accent)' : 'var(--border-strong)';
  const knobBg = checked ? 'var(--accent-contrast)' : 'var(--surface)';
  const knobLeft = checked ? sizePx - knobPx - 3 : 3;
  const trackHeight = size === 'lg' ? 52 : size === 'sm' ? 36 : 44;
  const handleChange = () => { if (disabled) return; onChange?.(!checked); };
  return (
    <div className="tirbeo-field" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span
          role="switch"
          aria-checked={checked}
          tabIndex={disabled ? -1 : 0}
          onClick={handleChange}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleChange(); } }}
          style={{ width: sizePx, height: trackHeight, borderRadius: 999, background: trackBg, position: 'relative', cursor: disabled ? 'not-allowed' : 'pointer', transition: 'background-color 180ms ease' }}
        >
          <span style={{ position: 'absolute', top: (trackHeight - knobPx) / 2, left: checked ? sizePx - knobPx - 3 : 3, width: knobPx, height: knobPx, borderRadius: '50%', background: knobBg, boxShadow: '0 2px 6px rgba(0,0,0,0.25)', transition: 'left 180ms cubic-bezier(0.32,0.72,0,1)' }} />
        </span>
        {label ? <label htmlFor={id} className="tb-label" style={{ margin: 0 }}>{label}</label> : <span className="tb-label" style={{ margin: 0 }}>{label}</span>}
      </div>
      {description ? <span className="tb-hint">{description}</span> : null}
      <input type="hidden" name={name} value={checked ? 'true' : 'false'} />
    </div>
  );
}

export interface TirbeoSliderProps {
  min?: number;
  max?: number;
  step?: number;
  value: number;
  onChange?: (value: number) => void;
  disabled?: boolean;
  label?: string;
}

export function TirbeoSlider({ min = 0, max = 100, step = 1, value, onChange, disabled = false, label }: TirbeoSliderProps) {
  const pct = ((value - min) / Math.max(1, max - min)) * 100;
  const commit = (next: number) => { if (disabled) return; onChange?.(next); };
  return (
    <div className="tirbeo-field" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {label ? <div className="tb-label">{label}</div> : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => commit(Number(e.target.value))} style={{ flex: 1, accentColor: 'var(--accent)' }} aria-label={label} />
        <span style={{ minWidth: 40, textAlign: 'right', fontSize: 13, color: 'var(--fg)' }}>{value}</span>
      </div>
    </div>
  );
}

export { CircleAlert };
