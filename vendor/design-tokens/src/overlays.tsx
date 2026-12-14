'use client';

import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useAnchoredPosition, useEscape, useOutsideClick, Portal } from './primitives';
import type { Placement } from './core';
import { Check, CircleAlert, Info } from './react';

/* ── Modal ─────────────────────────────────────────────────────────── */
export interface TirbeoModalProps {
  open: boolean;
  onClose?: () => void;
  title?: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  closeOnOverlay?: boolean;
  closeOnEscape?: boolean;
}

export function TirbeoModal({ open, onClose, title, description, children, footer, size = 'md', closeOnOverlay = true, closeOnEscape = true }: TirbeoModalProps) {
  useEscape(() => { if (closeOnEscape) onClose?.(); }, open);
  if (!open) return null;
  const width = size === 'lg' ? 720 : size === 'sm' ? 420 : 560;
  const panelStyle: React.CSSProperties = {
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '100%',
    maxWidth: width,
    maxHeight: '85dvh',
    display: 'flex',
    flexDirection: 'column',
    background: 'var(--surface-2)',
    border: '1px solid var(--border)',
    borderRadius: 20,
    overflow: 'hidden',
    boxShadow: '0 40px 90px -18px rgba(0,0,0,0.55)',
  };
  const headerStyle: React.CSSProperties = { padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 };
  const bodyStyle: React.CSSProperties = { padding: 20, overflowY: 'auto' };
  const footerStyle: React.CSSProperties = { padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 8 };
  const closeBtn: React.CSSProperties = { border: 0, background: 'transparent', padding: 6, display: 'inline-flex', cursor: 'pointer', color: 'var(--muted)' };
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100 }} onClick={() => { if (closeOnOverlay) onClose?.(); }}>
      <div style={panelStyle} role="dialog" aria-modal="true" aria-label={title}>
        {title ? <div style={headerStyle}><div style={{ fontSize: 16, fontWeight: 600, color: 'var(--fg)' }}>{title}</div><button type="button" aria-label="Close" onClick={() => onClose?.()} style={closeBtn}><XIcon /></button></div> : null}
        {description ? <div style={{ ...headerStyle, borderBottom: 0, paddingBottom: 0 }}><div style={{ fontSize: 13, color: 'var(--muted)' }}>{description}</div></div> : null}
        <div style={bodyStyle}>{children}</div>
        {footer ? <div style={footerStyle}>{footer}</div> : null}
      </div>
    </div>
  );
}

function XIcon() {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12" /></svg>;
}

/* ── Dialog ───────────────────────────────────────────────────────── */
export interface TirbeoDialogProps {
  open: boolean;
  onClose?: () => void;
  title?: string;
  content?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

export function TirbeoDialog({ open, onClose, title, content, footer, size = 'md' }: TirbeoDialogProps) {
  const width = size === 'lg' ? 680 : size === 'sm' ? 420 : 560;
  if (!open) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100 }} onClick={() => onClose?.()}>
      <div style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '100%', maxWidth: width, maxHeight: '85dvh', display: 'flex', flexDirection: 'column', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, overflow: 'hidden', boxShadow: '0 40px 90px -18px rgba(0,0,0,0.55)' }} role="dialog" aria-modal="true" aria-label={title}>
        {title ? <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><div style={{ fontSize: 16, fontWeight: 600, color: 'var(--fg)' }}>{title}</div><button type="button" aria-label="Close" onClick={() => onClose?.()} style={{ border: 0, background: 'transparent', padding: 6, display: 'inline-flex', cursor: 'pointer', color: 'var(--muted)' }}><XIcon /></button></div> : null}
        <div style={{ padding: 20, overflowY: 'auto' }}>{content}</div>
        {footer ? <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>{footer}</div> : null}
      </div>
    </div>
  );
}

/* ── AlertDialog ──────────────────────────────────────────────────── */
export interface TirbeoAlertDialogProps {
  open: boolean;
  onClose?: () => void;
  onConfirm?: () => void;
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export function TirbeoAlertDialog({ open, onClose, onConfirm, title, description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false }: TirbeoAlertDialogProps) {
  useEscape(() => { if (open) onClose?.(); }, open);
  if (!open) return null;
  const confirmBg = danger ? 'var(--danger)' : 'var(--accent)';
  const confirmColor = danger ? 'var(--accent-contrast)' : 'var(--accent-contrast)';
  const panelStyle: React.CSSProperties = { position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '100%', maxWidth: 420, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 20, boxShadow: '0 40px 90px -18px rgba(0,0,0,0.55)' };
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100 }} onClick={() => onClose?.()}>
      <div style={panelStyle} role="alertdialog" aria-modal="true" aria-label={title}>
        {title ? <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--fg)', marginBottom: 8 }}>{title}</div> : null}
        {description ? <div style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 16 }}>{description}</div> : null}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={() => onClose?.()} style={{ height: 42, padding: '0 16px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontWeight: 600, cursor: 'pointer' }}>{cancelLabel}</button>
          <button type="button" onClick={() => { onConfirm?.(); onClose?.(); }} style={{ height: 42, padding: '0 16px', borderRadius: 12, border: 0, background: confirmBg, color: confirmColor, fontWeight: 600, cursor: 'pointer' }}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

/* ── Drawer / Sheet ───────────────────────────────────────────────── */
export interface TirbeoDrawerProps {
  open: boolean;
  onClose?: () => void;
  children?: ReactNode;
  title?: string;
}

export function TirbeoDrawer({ open, onClose, children, title }: TirbeoDrawerProps) {
  const [currentOpen, setCurrentOpen] = useState(false);
  const isOpen = open ?? currentOpen;
  const setOpen = (next: boolean) => { if (open === undefined) setCurrentOpen(next); onClose?.(); if (!next) onClose?.(); };
  if (!isOpen) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100 }} onClick={() => setOpen(false)}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(15,18,26,0.55)' }} />
      <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: '100%', maxWidth: 420, background: 'var(--surface-2)', borderLeft: '1px solid var(--border)', borderRadius: '20px 0 0 20px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
        {title ? <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><div style={{ fontSize: 16, fontWeight: 600, color: 'var(--fg)' }}>{title}</div><button type="button" aria-label="Close" onClick={() => setOpen(false)} style={{ border: 0, background: 'transparent', padding: 6, display: 'inline-flex', cursor: 'pointer', color: 'var(--muted)' }}>✕</button></div> : null}
        <div style={{ padding: 20, overflowY: 'auto' }}>{children}</div>
      </div>
    </div>
  );
}

export interface TirbeoSheetProps {
  open: boolean;
  onClose?: () => void;
  children?: ReactNode;
  title?: string;
  side?: 'bottom' | 'top';
}

export function TirbeoSheet({ open, onClose, children, title, side = 'bottom' }: TirbeoSheetProps) {
  const [currentOpen, setCurrentOpen] = useState(false);
  const isOpen = open ?? currentOpen;
  const setOpen = (next: boolean) => { if (open === undefined) setCurrentOpen(next); onClose?.(); if (!next) onClose?.(); };
  if (!isOpen) return null;
  const panelStyle: React.CSSProperties = side === 'bottom'
    ? { position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 100, background: 'var(--surface-2)', border: '1px solid var(--border)', borderBottom: 0, borderRadius: '20px 20px 0 0', overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '85dvh' }
    : { position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, background: 'var(--surface-2)', border: '1px solid var(--border)', borderTop: 0, borderRadius: '0 0 20px 20px', overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '85dvh' };
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100 }} onClick={() => setOpen(false)}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(15,18,26,0.55)' }} />
      <div style={panelStyle} onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}><div style={{ fontSize: 16, fontWeight: 600, color: 'var(--fg)' }}>{title}</div></div>
        <div style={{ padding: 20, overflowY: 'auto' }}>{children}</div>
      </div>
    </div>
  );
}

/* ── Popover ─────────────────────────────────────────────────────── */
export interface TirbeoPopoverProps {
  open: boolean;
  onClose?: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  children: ReactNode;
  placement?: Placement;
  width?: number;
  align?: 'start' | 'end';
}

export function TirbeoPopover({ open, onClose, anchorRef, children, placement = 'bottom-start', width = 280, align = 'start' }: TirbeoPopoverProps) {
  const box = useAnchoredPosition(anchorRef, open, placement, true);
  useOutsideClick([anchorRef], () => { if (open) onClose?.(); }, open);
  useEscape(() => { if (open) onClose?.(); }, open);
  if (!open) return null;
  const panelStyle: React.CSSProperties = {
    position: 'fixed',
    top: box.top,
    left: align === 'end' ? box.left + (box.width ?? width) - width : box.left,
    width,
    zIndex: 90,
    transform: `translateY(${box.placement === 'top' ? '-100%' : '0'})`,
    transformOrigin: align === 'end' ? 'right top' : 'left top',
    marginTop: box.placement === 'bottom' ? 0 : -6,
    background: 'var(--surface-2)',
    border: '1px solid var(--border)',
    borderRadius: 16,
    padding: 6,
    boxShadow: '0 24px 60px -12px rgba(0,0,0,0.45)',
  };
  return (
    <Portal>
      <div style={{ position: 'fixed', inset: 0, zIndex: 80 }} onClick={() => onClose?.()} />
      <div style={panelStyle} onClick={(e) => e.stopPropagation()}>{children}</div>
    </Portal>
  );
}

/* ── Tooltip ─────────────────────────────────────────────────────── */
export interface TirbeoTooltipProps {
  open: boolean;
  onClose?: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  content: string;
  placement?: Placement;
}

export function TirbeoTooltip({ open, onClose, anchorRef, content, placement = 'bottom-start' }: TirbeoTooltipProps) {
  const box = useAnchoredPosition(anchorRef, open, placement, false);
  if (!open) return null;
  const panelStyle: React.CSSProperties = { position: 'fixed', top: box.top, left: box.left, zIndex: 120, background: 'var(--fg)', color: 'var(--bg)', padding: '6px 10px', borderRadius: 8, fontSize: 12, maxWidth: 240 };
  return (
    <Portal>
      <div style={{ position: 'fixed', inset: 0, zIndex: 110 }} onClick={() => onClose?.()} />
      <div style={panelStyle} onClick={(e) => e.stopPropagation()}>{content}</div>
    </Portal>
  );
}

/* ── Toasts ───────────────────────────────────────────────────────── */
export interface TirbeoToast {
  id: string;
  title?: string;
  description?: string;
  variant?: 'default' | 'success' | 'error';
  duration?: number;
}

export interface TirbeoToastContextValue {
  push: (toast: Omit<TirbeoToast, 'id'>) => string;
  dismiss: (id: string) => void;
}

const TirbeoToastContext = React.createContext<TirbeoToastContextValue | null>(null);

export function TirbeoToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<TirbeoToast[]>([]);
  const push = useCallback((toast: Omit<TirbeoToast, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    if (toast.duration === undefined) return id;
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), Math.max(1200, toast.duration));
    return id;
  }, []);
  const dismiss = useCallback((id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);
  const value = useMemo(() => ({ push, dismiss }), [push, dismiss]);
  const stackStyle: React.CSSProperties = { position: 'fixed', bottom: 24, right: 24, zIndex: 130, display: 'flex', flexDirection: 'column', gap: 8, width: 'min(360px, calc(100vw - 32px))' };
  const renderToast = (t: TirbeoToast) => {
    const bg = t.variant === 'success' ? 'var(--success)' : t.variant === 'error' ? 'var(--danger)' : 'var(--surface-2)';
    const fg = t.variant === 'success' ? 'var(--accent-contrast)' : t.variant === 'error' ? 'var(--accent-contrast)' : 'var(--fg)';
    const border = `1px solid ${t.variant === 'success' ? 'var(--success)' : t.variant === 'error' ? 'var(--danger)' : 'var(--border)'}`;
    return (
      <div style={{ background: bg, border, borderRadius: 14, padding: '12px 14px', boxShadow: '0 20px 50px -10px rgba(0,0,0,0.5)' }}>
        {t.title ? <div style={{ fontSize: 14, fontWeight: 600, color: fg }}>{t.title}</div> : null}
        {t.description ? <div style={{ fontSize: 13, color: fg, marginTop: 2, opacity: 0.85 }}>{t.description}</div> : null}
      </div>
    );
  };
  return (
    <TirbeoToastContext.Provider value={value}>
      {children}
      <div style={stackStyle} aria-live="polite">
        {toasts.map((t) => <div key={t.id}>{renderToast(t)}</div>)}
      </div>
    </TirbeoToastContext.Provider>
  );
}

export const TirbeoToaster = TirbeoToastProvider;

export function useTirbeoToast(): TirbeoToastContextValue {
  const ctx = useContext(TirbeoToastContext);
  if (!ctx) throw new Error('useTirbeoToast must be used within TirbeoToastProvider');
  return ctx;
}

export interface TirbeoToastProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title?: string;
  description?: string;
  variant?: 'default' | 'success' | 'error';
}

export function TirbeoToast({ open, onOpenChange, title, description, variant = 'default' }: TirbeoToastProps) {
  const ctx = useContext(TirbeoToastContext);
  const close = () => { onOpenChange?.(false); };
  const push = ctx?.push;
  if (open) {
    push?.({ title, description, variant });
    close();
  }
  return null;
}

/* ── Alert ────────────────────────────────────────────────────────── */
export interface TirbeoAlertProps {
  open?: boolean;
  title?: string;
  description?: string;
  onClose?: () => void;
}

export function TirbeoAlert({ open = false, title, description, onClose }: TirbeoAlertProps) {
  const ctx = useContext(TirbeoToastContext);
  useEffect(() => { if (open) ctx?.push({ title, description, variant: 'error', duration: 5200 }); }, [open, title, description, ctx]);
  if (!open) return null;
  const panelStyle: React.CSSProperties = { display: 'flex', gap: 12, alignItems: 'flex-start', background: 'var(--surface-2)', border: '1px solid var(--danger)', borderRadius: 14, padding: '14px 16px' };
  return (
    <div style={panelStyle}>
      <CircleAlert size={18} style={{ color: 'var(--danger)', flex: 'none', marginTop: 1 }} />
      <div style={{ flex: 1 }}>
        {title ? <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg)' }}>{title}</div> : null}
        {description ? <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>{description}</div> : null}
      </div>
      {onClose ? <button type="button" aria-label="Close" onClick={onClose} style={{ border: 0, background: 'transparent', padding: 4, cursor: 'pointer', color: 'var(--muted)' }}><XIcon /></button> : null}
    </div>
  );
}

/* ── Banner ───────────────────────────────────────────────────────── */
export interface TirbeoBannerProps {
  open: boolean;
  title?: string;
  description?: string;
  onClose?: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

export function TirbeoBanner({ open, title, description, onClose, actionLabel, onAction }: TirbeoBannerProps) {
  if (!open) return null;
  const panelStyle: React.CSSProperties = { display: 'flex', gap: 12, alignItems: 'center', background: 'var(--surface-2)', border: '1px solid var(--border)', borderLeft: `3px solid var(--accent)`, borderRadius: 14, padding: '12px 16px' };
  return (
    <div style={panelStyle}>
      <Info size={18} style={{ color: 'var(--accent)', flex: 'none', marginTop: 1 }} />
      <div style={{ flex: 1 }}>
        {title ? <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg)' }}>{title}</div> : null}
        {description ? <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>{description}</div> : null}
      </div>
      {actionLabel ? <button type="button" onClick={onAction} style={{ height: 34, padding: '0 12px', borderRadius: 10, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 600, cursor: 'pointer' }}>{actionLabel}</button> : null}
      {onClose ? <button type="button" aria-label="Close" onClick={onClose} style={{ border: 0, background: 'transparent', padding: 6, cursor: 'pointer', color: 'var(--muted)' }}>✕</button> : null}
    </div>
  );
}

/* ── Progress / Spinner / Skeleton / Empty / Error / Confirm ─────── */
export interface TirbeoProgressProps {
  value?: number;
  indeterminate?: boolean;
  label?: string;
}

export function TirbeoProgress({ value, indeterminate = false, label }: TirbeoProgressProps) {
  const pct = typeof value === 'number' ? Math.max(0, Math.min(100, value)) : 0;
  const width = indeterminate ? '40%' : `${pct}%`;
  const panelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 };
  const trackStyle: React.CSSProperties = { width: '100%', height: 6, borderRadius: 999, background: 'var(--track)', overflow: 'hidden' };
  const fillStyle: React.CSSProperties = { width, height: '100%', borderRadius: 999, background: 'var(--accent)', transition: 'width 180ms ease' };
  return (
    <div style={panelStyle}>
      {label ? <div style={{ fontSize: 13, color: 'var(--muted)' }}>{label}</div> : null}
      <div style={trackStyle}><div style={indeterminate ? { ...fillStyle, width: '40%', background: 'var(--accent)' } : fillStyle} /></div>
    </div>
  );
}

export interface TirbeoSpinnerProps {
  size?: number;
  label?: string;
}

export function TirbeoSpinner({ size = 20, label }: TirbeoSpinnerProps) {
  const panelStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8 };
  const box: React.CSSProperties = { width: size, height: size, borderRadius: '50%', border: '2px solid var(--track)', borderTopColor: 'var(--accent)', display: 'inline-block' };
  return <div style={panelStyle}><span style={box} />{label ? <span style={{ fontSize: 13, color: 'var(--muted)' }}>{label}</span> : null}</div>;
}

export interface TirbeoSkeletonProps {
  width?: number | string;
  height?: number | string;
}

export function TirbeoSkeleton({ width = '100%', height = 14 }: TirbeoSkeletonProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const box: React.CSSProperties = { width, height, borderRadius: 8, background: 'var(--track)' };
  return <div style={panelStyle}><div style={box} /><div style={{ ...box, width: '60%' }} /></div>;
}

export interface TirbeoEmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function TirbeoEmptyState({ title, description, actionLabel, onAction }: TirbeoEmptyStateProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 8, padding: '40px 20px', background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20 };
  const titleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 600, color: 'var(--fg)' };
  const descStyle: React.CSSProperties = { fontSize: 13, color: 'var(--muted)' };
  return (
    <div style={panelStyle}>
      <div style={{ fontSize: 40, color: 'var(--muted)' }}>∅</div>
      <div style={titleStyle}>{title}</div>
      {description ? <div style={descStyle}>{description}</div> : null}
      {actionLabel ? <button type="button" onClick={onAction} style={{ height: 40, padding: '0 16px', borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 600, cursor: 'pointer' }}>{actionLabel}</button> : null}
    </div>
  );
}

export interface TirbeoErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export function TirbeoErrorState({ title = 'Something went wrong', description, onRetry }: TirbeoErrorStateProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 8, padding: '40px 20px', background: 'var(--surface-2)', border: '1px solid var(--danger)', borderRadius: 20 };
  const titleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 600, color: 'var(--fg)' };
  const descStyle: React.CSSProperties = { fontSize: 13, color: 'var(--muted)' };
  const retryBtn: React.CSSProperties = { height: 40, padding: '0 16px', borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 600, cursor: 'pointer' };
  const cancelBtn: React.CSSProperties = { height: 40, padding: '0 16px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontWeight: 600, cursor: 'pointer' };
  return (
    <div style={panelStyle}>
      <CircleAlert size={36} style={{ color: 'var(--danger)' }} />
      <div style={titleStyle}>{title}</div>
      {description ? <div style={descStyle}>{description}</div> : null}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        {onRetry ? <button type="button" onClick={onRetry} style={retryBtn}>Retry</button> : null}
        <button type="button" style={cancelBtn}>Close</button>
      </div>
    </div>
  );
}

export interface TirbeoConfirmProps {
  open: boolean;
  onClose?: () => void;
  onConfirm?: () => void;
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export function TirbeoConfirm({ open, onClose, onConfirm, title = 'Are you sure?', description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false }: TirbeoConfirmProps) {
  return <TirbeoAlertDialog open={open} onClose={onClose} onConfirm={onConfirm} title={title} description={description} confirmLabel={confirmLabel} cancelLabel={cancelLabel} danger={danger} />;
}
