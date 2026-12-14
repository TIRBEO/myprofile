'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Check, ChevronDown, Search, X } from './react';
import { useAnchoredPosition, useEscape, useOutsideClick, Portal } from './primitives';
import { cn, type OptionValue, type Placement, type TirbeoOption } from './core';
import { useDebouncedValue } from './hooks';
import { TirbeoPopover } from './overlays';
import type { TirbeoSize } from './core';

export interface ActionItem {
  id: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
}

interface AnchorBox {
  top: number;
  left: number;
  width?: number;
  placement: 'top' | 'bottom';
}

export interface TirbeoDropdownProps {
  options: TirbeoOption[];
  value?: OptionValue | OptionValue[];
  onChange?: (value: OptionValue | OptionValue[]) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: string;
  placeholder?: string;
  id?: string;
  placement?: Placement;
  searchable?: boolean;
  multiple?: boolean;
  variant?: 'menu' | 'modal';
  disabled?: boolean;
  autoSelect?: boolean;
  emptyText?: string;
  size?: TirbeoSize;
}

export function TirbeoDropdown({
  options,
  value,
  onChange,
  open,
  onOpenChange,
  label,
  placeholder,
  id,
  placement = 'bottom-start',
  searchable = false,
  multiple = false,
  variant = 'menu',
  disabled = false,
  autoSelect = false,
  emptyText,
  size = 'md',
}: TirbeoDropdownProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpenState = useCallback(
    (next: boolean) => {
      if (open === undefined) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [open, onOpenChange],
  );
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 150);
  const box = useAnchoredPosition(anchorRef, isOpen, placement, true);

  const visible = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, debouncedQuery]);

  const selected: TirbeoOption[] = useMemo(() => {
    if (multiple) {
      const arr = Array.isArray(value) ? (value as string[]) : value ? [String(value)] : [];
      return options.filter((o) => arr.includes(o.value));
    }
    const target = value;
    return options.filter((o) => o.value === target);
  }, [options, value, multiple]);

  const currentLabel = multiple ? (selected.map((o) => o.label).join(', ') || placeholder) : (selected[0]?.label ?? placeholder);

  const button = (
    <div ref={anchorRef} style={{ position: 'relative', display: 'inline-block', width: '100%' }}>
      {label ? <div className="tb-label">{label}</div> : null}
      <div className="tb-control">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: size === 'lg' ? 48 : size === 'sm' ? 40 : 44, padding: '0 12px' }}>
          {multiple ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', flex: 1, flexWrap: 'wrap', gap: 6 }}>
              {selected.length === 0 ? <span style={{ color: 'var(--muted)' }}>{placeholder}</span> : selected.map((o) => <span key={o.value} className="tb-chip">{o.label}</span>)}
            </span>
          ) : (
            <span style={{ flex: 1, color: currentLabel ? 'var(--fg)' : 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{currentLabel}</span>
          )}
          <button type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={isOpen} onClick={() => setOpenState(!isOpen)} style={{ border: 0, background: 'transparent', padding: 4, display: 'inline-flex', cursor: 'pointer', color: 'var(--muted)', alignItems: 'center' }}>
            <ChevronDown className="size-4" style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 180ms ease' }} />
          </button>
        </div>
      </div>
      {isOpen ? (
        <DropdownPanel
          box={box}
          id={id ?? 'tirbeo-dropdown-panel'}
          options={visible}
          multiple={multiple}
          selected={selected}
          onSelect={(o) => {
            if (multiple) {
              const next = Array.isArray(value) ? [...(value as string[])] : value ? [String(value)] : [];
              const idx = next.indexOf(o.value);
              if (idx >= 0) next.splice(idx, 1);
              else next.push(o.value);
              onChange?.(next);
            } else {
              onChange?.(o.value);
              if (autoSelect) setOpenState(false);
            }
          }}
          onQuery={setQuery}
          query={query}
          emptyText={emptyText}
          onClose={() => setOpenState(false)}
          searchable={searchable}
        />
      ) : null}
    </div>
  );

  if (variant === 'modal') {
    if (!isOpen) return <div style={{ display: 'block' }}>{button}</div>;
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,18,26,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div style={{ width: '100%', maxWidth: 560, maxHeight: '80dvh', display: 'flex', flexDirection: 'column', background: 'var(--surface-2)', borderRadius: 20, border: '1px solid var(--border)', overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div className="tb-label" style={{ margin: 0 }}>{label}</div>
            <button type="button" aria-label="Close" onClick={() => setOpenState(false)} style={{ border: 0, background: 'transparent', padding: 6, display: 'inline-flex', cursor: 'pointer', color: 'var(--muted)' }}><X className="size-4" /></button>
          </div>
          <div style={{ padding: 16, overflowY: 'auto' }}>
            {searchable ? (
              <div style={{ position: 'relative', marginBottom: 12 }}>
                <Search className="size-4" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" style={{ width: '100%', height: 44, paddingLeft: 36, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 14 }} />
              </div>
            ) : null}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {visible.map((o) => {
                const isSel = multiple ? Array.isArray(value) && (value as string[]).includes(o.value) : value === o.value;
                return (
                  <button key={o.value} type="button" disabled={o.disabled} onClick={() => { onChange?.(o.value); if (autoSelect) setOpenState(false); }} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 12px', borderRadius: 12, border: '1px solid transparent', background: isSel ? 'var(--accent-soft)' : 'transparent', color: 'var(--fg)', cursor: o.disabled ? 'not-allowed' : 'pointer', textAlign: 'left' }}>
                    <span style={{ width: 18, display: 'inline-flex', justifyContent: 'center' }}>{isSel ? <Check className="size-4" style={{ color: 'var(--accent)' }} /> : null}</span>
                    <span style={{ flex: 1, fontSize: 14, color: 'var(--fg)' }}>{o.label}</span>
                    {o.description ? <span style={{ fontSize: 12, color: 'var(--muted)' }}>{o.description}</span> : null}
                  </button>
                );
              })}
              {visible.length === 0 ? <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>{emptyText ?? 'No results'}</div> : null}
            </div>
          </div>
          <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={() => setOpenState(false)} style={{ border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '10px 16px', borderRadius: 12, fontWeight: 600, cursor: 'pointer' }}>Close</button>
            {autoSelect && onChange && visible[0] ? <button type="button" onClick={() => { onChange(visible[0].value); setOpenState(false); }} style={{ border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', padding: '10px 18px', borderRadius: 12, fontWeight: 600, cursor: 'pointer' }}>Select</button> : null}
          </div>
        </div>
      </div>
    );
  }

  return <div style={{ display: 'block' }}>{button}</div>;
}

export function DropdownPanel({
  box,
  id,
  options,
  multiple,
  selected,
  onSelect,
  onQuery,
  query,
  emptyText,
  onClose,
  searchable,
  placement,
  label,
}: {
  box: AnchorBox;
  id: string;
  options: TirbeoOption[];
  multiple: boolean;
  selected: TirbeoOption[];
  onSelect: (o: TirbeoOption) => void;
  onQuery: (q: string) => void;
  query: string;
  emptyText?: string;
  onClose: () => void;
  searchable: boolean;
  placement?: Placement;
  label?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [focusBorder, setFocusBorder] = useState('var(--border)');
  const [highlight, setHighlight] = useState(0);

  useOutsideClick([ref], onClose);
  useEscape(onClose);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlight((h) => Math.min(h + 1, Math.max(0, options.length - 1)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = options[highlight];
      if (target) onSelect(target);
    } else if (event.key === 'Tab') {
      onClose();
    }
  };

  useEffect(() => {
    setHighlight(0);
  }, [query, options.length]);

  return (
    <div
      ref={ref}
      id={id}
      onKeyDown={onKeyDown}
      style={{
        position: 'fixed',
        top: box.top,
        left: box.left,
        width: box.width,
        zIndex: 80,
        transform: `translateY(${box.placement === 'top' ? '-100%' : '0'}) translateX(${placement?.endsWith('end') ? '-100%' : '0'})`,
        transformOrigin: placement?.endsWith('end') ? 'right top' : 'left top',
        marginTop: box.placement === 'bottom' ? 0 : -6,
        maxHeight: 320,
        overflowY: 'auto',
        background: 'var(--surface-2)',
        border: `1px solid ${focusBorder}`,
        borderRadius: 16,
        padding: 6,
        boxShadow: '0 24px 60px -12px rgba(0,0,0,0.45)',
      }}
    >
      {searchable ? (
        <div style={{ position: 'relative', margin: '4px 4px 8px' }}>
          <Search className="size-4" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
          <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search…" onFocus={() => setFocusBorder('var(--accent)')} onBlur={() => setFocusBorder('var(--border)')} style={{ width: '100%', height: 40, paddingLeft: 36, borderRadius: 12, border: `1px solid ${focusBorder}`, background: 'var(--surface)', color: 'var(--fg)', fontSize: 14 }} />
        </div>
      ) : null}
      <div role="listbox" aria-label={typeof label === 'string' ? label : 'Options'}>
        {options.map((o, i) => {
          const isSel = multiple ? selected.includes(o) : selected[0]?.value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={isSel}
              onMouseEnter={() => setHighlight(i)}
              onClick={() => onSelect(o)}
              style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 12px', borderRadius: 12, border: '1px solid transparent', background: isSel ? 'var(--accent-soft)' : 'transparent', opacity: o.disabled ? 0.45 : 1, cursor: o.disabled ? 'not-allowed' : 'pointer', textAlign: 'left' }}
            >
              <span style={{ width: 18, display: 'inline-flex', justifyContent: 'center' }}>
                {multiple ? (
                  <span style={{ width: 16, height: 16, borderRadius: 6, border: `1px solid ${isSel ? 'var(--accent)' : 'var(--border-strong)'}`, background: isSel ? 'var(--accent)' : 'transparent', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    {isSel ? <Check className="size-3" style={{ color: 'var(--accent-contrast)' }} /> : null}
                  </span>
                ) : isSel ? (
                  <Check className="size-4" style={{ color: 'var(--accent)' }} />
                ) : null}
              </span>
              <span style={{ flex: 1, fontSize: 14, color: 'var(--fg)' }}>{o.label}</span>
              {o.description ? <span style={{ fontSize: 12, color: 'var(--muted)' }}>{o.description}</span> : null}
            </button>
          );
        })}
      </div>
      {options.length === 0 ? <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>{emptyText ?? 'No results'}</div> : null}
    </div>
  );
}

export interface TirbeoSelectProps {
  options: TirbeoOption[];
  value?: OptionValue;
  onChange?: (value: OptionValue | OptionValue[]) => void;
  placeholder?: string;
  label?: string;
  searchable?: boolean;
  size?: TirbeoSize;
  disabled?: boolean;
  autoSelect?: boolean;
}

export function TirbeoSelect({ options, value, onChange, placeholder, label, searchable = false, size = 'md', disabled = false, autoSelect = false }: TirbeoSelectProps) {
  return (
    <TirbeoDropdown
      options={options}
      value={value}
      onChange={onChange}
      label={label}
      placeholder={placeholder}
      searchable={searchable}
      autoSelect={autoSelect}
      disabled={disabled}
      size={size}
    />
  );
}

export interface TirbeoMultiSelectProps {
  options: TirbeoOption[];
  value?: Array<OptionValue>;
  onChange?: (value: OptionValue | OptionValue[]) => void;
  placeholder?: string;
  label?: string;
  searchable?: boolean;
  size?: TirbeoSize;
  disabled?: boolean;
}

export function TirbeoMultiSelect({ options, value, onChange, placeholder, label, searchable = false, size = 'md', disabled = false }: TirbeoMultiSelectProps) {
  return (
    <TirbeoDropdown options={options} value={value} onChange={(v) => { const arr = Array.isArray(v) ? v : [v]; onChange?.(arr); }} label={label} placeholder={placeholder} searchable={searchable} multiple size={size} disabled={disabled} />
  );
}

export interface TirbeoComboboxProps {
  options: TirbeoOption[];
  value?: OptionValue;
  onChange?: (value: OptionValue) => void;
  placeholder?: string;
  creatable?: boolean;
  onCreate?: (value: string) => void;
  autoSelect?: boolean;
  searchable?: boolean;
  disabled?: boolean;
}

export function TirbeoCombobox({ options, value, onChange, placeholder, creatable = false, onCreate, autoSelect = false, searchable = true, disabled = false }: TirbeoComboboxProps) {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 150);
  const q = debouncedQuery.trim().toLowerCase();
  const visible = useMemo(() => {
    const base = options;
    if (!q) return base;
    return base.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, q]);
  const creatableValue = `__create__${query.trim()}`;
  const filtered = creatable && query.trim() ? [...visible, { label: query.trim(), value: creatableValue, disabled: false }] : visible;
  return (
    <div className="tirbeo-field w-full">
      <div className="tb-label">{placeholder}</div>
      <input className="tb-control" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder ?? 'Search…'} style={{ width: '100%', height: 44, padding: '0 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 14 }} />
      <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 220, overflowY: 'auto', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 12, padding: 6 }}>
        {filtered.slice(0, 8).map((o) => (
          <button key={o.value} type="button" onClick={() => { if (o.value.startsWith('__create__')) onCreate?.(o.value.slice('__create__'.length)); else onChange?.(o.value); setQuery(''); }} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '8px 10px', borderRadius: 10, border: 0, background: 'transparent', color: 'var(--fg)', cursor: 'pointer', textAlign: 'left' }}>
            <Search className="size-4" style={{ color: 'var(--muted)' }} />
            <span style={{ fontSize: 14 }}>{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export interface TirbeoAutocompleteProps {
  options: TirbeoOption[];
  value?: OptionValue;
  onChange?: (value: OptionValue) => void;
  placeholder?: string;
  loading?: boolean;
  disabled?: boolean;
}

export function TirbeoAutocomplete({ options, value, onChange, placeholder, loading = false, disabled = false }: TirbeoAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 150);
  const selected = options.find((o) => o.value === value);
  return (
    <div className="tirbeo-field w-full">
      <div className="tb-label">{placeholder}</div>
      <div style={{ position: 'relative' }}>
        <Search className="size-4" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
        <input className="tb-control" value={query} onChange={(e) => setQuery(e.target.value)} onFocus={() => setOpen(true)} placeholder={placeholder ?? 'Type to search…'} style={{ width: '100%', height: 44, paddingLeft: 36, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 14 }} />
      </div>
      {open ? (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 6, zIndex: 80, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 12, padding: 6, maxHeight: 260, overflowY: 'auto', boxShadow: '0 24px 60px -12px rgba(0,0,0,0.45)' }}>
          {loading ? <div style={{ padding: 14, color: 'var(--muted)', fontSize: 13 }}>Loading…</div> : null}
          {!loading && options.length === 0 ? <div style={{ padding: 14, color: 'var(--muted)', fontSize: 13 }}>No matches</div> : null}
          {!loading ? options.map((o) => (
            <button key={o.value} type="button" onMouseDown={() => { onChange?.(o.value); setOpen(false); setQuery(''); }} style={{ display: 'flex', width: '100%', padding: '9px 10px', borderRadius: 10, border: 0, background: 'transparent', color: 'var(--fg)', cursor: disabled ? 'not-allowed' : 'pointer', textAlign: 'left' }}>
              <span style={{ flex: 1, fontSize: 14 }}>{o.label}</span>
              {o.value === value ? <Check className="size-4" style={{ color: 'var(--accent)' }} /> : null}
            </button>
          )) : null}
        </div>
      ) : null}
      {selected && !open ? <div style={{ marginTop: 6, fontSize: 13, color: 'var(--muted)' }}>{selected.label}</div> : null}
    </div>
  );
}

export interface TirbeoMenuProps {
  actions: ActionItem[];
  trigger?: ReactNode;
  label?: string;
  disabled?: boolean;
}

export function TirbeoMenu({ actions, trigger, label, disabled = false }: TirbeoMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useOutsideClick([ref], () => setOpen(false));
  useEscape(() => setOpen(false), open);
  const triggerEl = trigger ?? (
    <button type="button" disabled={disabled} aria-haspopup="menu" aria-expanded={open} ref={ref as React.RefObject<HTMLButtonElement | null>} onClick={() => setOpen(true)} style={{ border: '1px solid var(--border)', background: 'var(--surface)', borderRadius: 12, padding: '10px 12px', display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--fg)', fontSize: 14, cursor: 'pointer', width: '100%' }} aria-label={label}>
      <ChevronDown className="size-4" style={{ transform: 'rotate(180deg)' }} />
    </button>
  );
  return (
    <div ref={ref} style={{ display: 'inline-block' }}>
      {triggerEl}
      {open ? (
        <Portal>
          <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => setOpen(false)} />
          <div style={{ position: 'fixed', top: 0, left: 0, zIndex: 91, padding: 0, background: 'transparent' }}>
            <div style={{ position: 'fixed', top: 40, left: 40, zIndex: 92, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 16, padding: 6, boxShadow: '0 24px 60px -12px rgba(0,0,0,0.45)', minWidth: 220 }}>
              {actions.map((a) => (
                <button key={a.id} type="button" disabled={a.disabled} onClick={() => { setOpen(false); a.onSelect?.(); }} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 12px', borderRadius: 12, border: 0, background: a.danger ? 'color-mix(in srgb, var(--danger) 10%, transparent)' : 'transparent', color: a.danger ? 'var(--danger)' : 'var(--fg)', cursor: a.disabled ? 'not-allowed' : 'pointer', textAlign: 'left' }}>
                  {a.icon ? React.cloneElement(a.icon as React.ReactElement<{ size?: number | string }>, { size: 16 }) : null}
                  <span style={{ flex: 1, fontSize: 14 }}>{a.label}</span>
                </button>
              ))}
            </div>
          </div>
        </Portal>
      ) : null}
    </div>
  );
}

export interface TirbeoContextMenuProps {
  actions: ActionItem[];
  children: React.ReactNode;
}

export function TirbeoContextMenu({ actions, children }: TirbeoContextMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useOutsideClick([ref], () => setOpen(false));
  useEscape(() => setOpen(false), open);
  const onContext = (e: React.MouseEvent) => { e.preventDefault(); setOpen(true); };
  return (
    <div ref={ref} onContextMenu={onContext} style={{ display: 'inline-block' }}>
      {children}
      {open ? (
        <Portal>
          <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => setOpen(false)} />
          <div style={{ position: 'fixed', top: 40, left: 40, zIndex: 92, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 16, padding: 6, boxShadow: '0 24px 60px -12px rgba(0,0,0,0.45)', minWidth: 220 }}>
            {actions.map((a) => (
              <button key={a.id} type="button" disabled={a.disabled} onClick={() => { setOpen(false); a.onSelect?.(); }} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 12px', borderRadius: 12, border: 0, background: 'transparent', color: a.danger ? 'var(--danger)' : 'var(--fg)', cursor: 'pointer', textAlign: 'left' }}>
                {a.icon ? React.cloneElement(a.icon as React.ReactElement<{ size?: number | string }>, { size: 16 }) : null}
                <span style={{ flex: 1, fontSize: 14 }}>{a.label}</span>
              </button>
            ))}
          </div>
        </Portal>
      ) : null}
    </div>
  );
}

export interface TirbeoCommandMenuProps {
  commands: Array<ActionItem & { keywords?: string }>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placeholder?: string;
}

export function TirbeoCommandMenu({ commands, open, onOpenChange, placeholder = 'Search commands…' }: TirbeoCommandMenuProps) {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 120);
  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const kwById = new Map<string, string[]>();
    for (const c of commands) kwById.set(c.id, (c.keywords ?? []) as string[]);
    if (!q) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(q) || (kwById.get(c.id) ?? []).some((k) => k.toLowerCase().includes(q)));
  }, [commands, debouncedQuery]);
  if (!open) return null;
  return (
    <Portal>
      <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => onOpenChange(false)} />
      <div style={{ position: 'fixed', top: '12vh', left: '50%', transform: 'translateX(-50%)', zIndex: 91, width: 'min(560px, calc(100vw - 32px))', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 12, boxShadow: '0 30px 80px -12px rgba(0,0,0,0.5)' }}>
        <div style={{ position: 'relative', marginBottom: 10 }}>
          <Search className="size-4" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} style={{ width: '100%', height: 44, paddingLeft: 40, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 15 }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 320, overflowY: 'auto' }}>
          {filtered.map((c) => (
            <button key={c.id} type="button" onClick={() => { onOpenChange(false); c.onSelect?.(); }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, border: 0, background: 'transparent', color: 'var(--fg)', cursor: 'pointer', textAlign: 'left' }}>
              {c.icon ? React.cloneElement(c.icon as React.ReactElement<{ size?: number | string }>, { size: 16 }) : null}
              <span style={{ flex: 1, fontSize: 14 }}>{c.label}</span>
            </button>
          ))}
          {filtered.length === 0 ? <div style={{ padding: 14, color: 'var(--muted)', fontSize: 13 }}>No commands</div> : null}
        </div>
      </div>
    </Portal>
  );
}

export interface TirbeoEmojiPickerProps {
  onSelect?: (emoji: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string;
}

export function TirbeoEmojiPicker({ onSelect, open, onOpenChange, placeholder = 'Emoji…' }: TirbeoEmojiPickerProps) {
  const emojis = useMemo(() => ['😀', '😄', '😁', '😂', '🤣', '😊', '😍', '😘', '😜', '🤔', '😅', '😭', '😎', '🥳', '😴', '🙌', '👍', '👎', '👏', '🙏', '💪', '🔥', '✨', '🎉', '❤️', '💯', '🚀', '⭐', '☀️', '🌙', '☕', '🍕', '⚽', '🎵', '💡', '✅', '❌', '⚠️'], []);
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => emojis.filter((e) => e.includes(query)), [emojis, query]);
  const [currentOpen, setCurrentOpen] = useState(false);
  const isOpen = open ?? currentOpen;
  const setIsOpen = (next: boolean) => { if (open === undefined) setCurrentOpen(next); onOpenChange?.(next); };
  if (!isOpen) return null;
  return (
    <Portal>
      <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => setIsOpen(false)} />
      <div style={{ position: 'fixed', top: '12vh', left: '50%', transform: 'translateX(-50%)', zIndex: 91, width: 'min(640px, calc(100vw - 32px))', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 14, boxShadow: '0 30px 80px -12px rgba(0,0,0,0.5)' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search className="size-4" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search emoji…" style={{ width: '100%', height: 40, paddingLeft: 36, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 14 }} />
          </div>
          <button type="button" onClick={() => setIsOpen(false)} style={{ border: 0, background: 'transparent', padding: 6, display: 'inline-flex', cursor: 'pointer', color: 'var(--muted)' }}><X className="size-4" /></button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))', gap: 4, maxHeight: 300, overflowY: 'auto' }}>
          {filtered.map((e) => (
            <button key={e} type="button" onClick={() => { onSelect?.(e); setIsOpen(false); }} style={{ fontSize: 24, padding: 8, borderRadius: 10, border: 0, background: 'transparent', cursor: 'pointer' }}>{e}</button>
          ))}
        </div>
      </div>
    </Portal>
  );
}

export interface TirbeoProfileMenuAction {
  id: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
}

export interface TirbeoProfileMenuProps {
  userId?: string;
  name?: string;
  email?: string;
  actions?: TirbeoProfileMenuAction[];
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function TirbeoProfileMenu({ userId, name, email, actions = [], trigger, open, onOpenChange }: TirbeoProfileMenuProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpenState = useCallback((next: boolean) => { if (open === undefined) setInternalOpen(next); onOpenChange?.(next); }, [open, onOpenChange]);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const content = (
    <div style={{ width: 280, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 16, padding: 8, boxShadow: '0 24px 60px -12px rgba(0,0,0,0.45)' }}>
      <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)', marginBottom: 6 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg)' }}>{name ?? 'Account'}</div>
        <div style={{ fontSize: 12, color: 'var(--muted)' }}>{email}</div>
      </div>
      {actions.map((a) => (
        <button key={a.id} type="button" disabled={a.disabled} onClick={() => { setOpenState(false); a.onSelect?.(); }} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 12px', borderRadius: 12, border: 0, background: a.danger ? 'color-mix(in srgb, var(--danger) 10%, transparent)' : 'transparent', color: a.danger ? 'var(--danger)' : 'var(--fg)', cursor: a.disabled ? 'not-allowed' : 'pointer', textAlign: 'left' }}>
          {a.icon ? React.cloneElement(a.icon as React.ReactElement<{ size?: number | string }>, { size: 16 }) : null}
          <span style={{ flex: 1, fontSize: 14 }}>{a.label}</span>
        </button>
      ))}
    </div>
  );
  return (
    <div ref={anchorRef} style={{ display: 'inline-block' }}>
      {trigger ?? (
        <button type="button" aria-haspopup="menu" aria-expanded={isOpen} onClick={() => setOpenState(true)} style={{ height: 44, padding: '0 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontWeight: 600, cursor: 'pointer' }}>
          Menu
        </button>
      )}
      <TirbeoPopover open={isOpen} onClose={() => setOpenState(false)} anchorRef={anchorRef} placement="bottom-end" width={280}>{content}</TirbeoPopover>
    </div>
  );
}

const LANGUAGES: TirbeoOption[] = [
  { label: 'English', value: 'en' },
  { label: 'Spanish', value: 'es' },
  { label: 'French', value: 'fr' },
  { label: 'German', value: 'de' },
  { label: 'Portuguese', value: 'pt' },
  { label: 'Italian', value: 'it' },
  { label: 'Japanese', value: 'ja' },
  { label: 'Korean', value: 'ko' },
];

const COUNTRIES: TirbeoOption[] = [
  { label: 'United States', value: 'US' },
  { label: 'United Kingdom', value: 'GB' },
  { label: 'Canada', value: 'CA' },
  { label: 'Australia', value: 'AU' },
  { label: 'Germany', value: 'DE' },
  { label: 'France', value: 'FR' },
  { label: 'Spain', value: 'ES' },
  { label: 'Italy', value: 'IT' },
  { label: 'Brazil', value: 'BR' },
  { label: 'India', value: 'IN' },
];

export interface TirbeoLanguageSelectProps {
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
}

export function TirbeoLanguageSelect({ value, onChange, placeholder = 'Select language' }: TirbeoLanguageSelectProps) {
  return <TirbeoDropdown options={LANGUAGES} value={value} onChange={(v) => onChange?.(String(v ?? ''))} label="Language" placeholder={placeholder} />;
}

export interface TirbeoCountrySelectProps {
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
}

export function TirbeoCountrySelect({ value, onChange, placeholder = 'Select country' }: TirbeoCountrySelectProps) {
  return <TirbeoDropdown options={COUNTRIES} value={value} onChange={(v) => onChange?.(String(v ?? ''))} label="Country" placeholder={placeholder} />;
}

export interface TirbeoGenderSelectProps {
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
}

export function TirbeoGenderSelect({ value, onChange, placeholder = 'Select gender' }: TirbeoGenderSelectProps) {
  const options: TirbeoOption[] = [
    { label: 'Female', value: 'female' },
    { label: 'Male', value: 'male' },
    { label: 'Non-binary', value: 'non-binary' },
    { label: 'Prefer not to say', value: 'private' },
  ];
  return <TirbeoDropdown options={options} value={value} onChange={(v) => onChange?.(String(v ?? ''))} label="Gender" placeholder={placeholder} />;
}

export interface TirbeoMentionSelectProps {
  users?: TirbeoOption[];
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
}

export function TirbeoMentionSelect({ users = [], value, onChange, placeholder = 'Mention user' }: TirbeoMentionSelectProps) {
  return <TirbeoDropdown options={users} value={value} onChange={(v) => onChange?.(String(v ?? ''))} label="Mentions" placeholder={placeholder} searchable />;
}

export interface TirbeoHashtagSelectProps {
  tags?: string[];
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
}

export function TirbeoHashtagSelect({ tags = [], value, onChange, placeholder = 'Hashtag' }: TirbeoHashtagSelectProps) {
  const options: TirbeoOption[] = tags.map((t) => ({ label: `#${t.replace(/^#/, '')}`, value: t.replace(/^#/, '') }));
  return <TirbeoDropdown options={options} value={value} onChange={(v) => onChange?.(String(v ?? ''))} label="Hashtags" placeholder={placeholder} />;
}
