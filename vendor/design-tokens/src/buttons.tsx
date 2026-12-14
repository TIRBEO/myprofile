'use client';

import React, { useState, useRef } from 'react';
import type { ReactNode } from 'react';
import { Check, Copy } from './react';
import { useOutsideClick, useEscape } from './primitives';

export interface TirbeoButtonProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'link';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  loading?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  onClick?: () => void;
  children?: ReactNode;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  loadingText?: string;
}

const variantBackground: Record<string, string> = {
  primary: 'var(--accent)',
  secondary: 'var(--surface-2)',
  outline: 'transparent',
  ghost: 'transparent',
  danger: 'var(--danger)',
  link: 'transparent',
};
const variantColor: Record<string, string> = {
  primary: 'var(--accent-contrast)',
  secondary: 'var(--fg)',
  outline: 'var(--fg)',
  ghost: 'var(--fg)',
  danger: 'var(--accent-contrast)',
  link: 'var(--accent)',
};
const variantBorder: Record<string, string> = {
  primary: 'transparent',
  secondary: 'var(--border)',
  outline: 'var(--border-strong)',
  ghost: 'transparent',
  danger: 'transparent',
  link: 'transparent',
};

export function TirbeoButton({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  disabled = false,
  type = 'button',
  onClick,
  children,
  leftIcon,
  rightIcon,
  loadingText,
}: TirbeoButtonProps) {
  const height = size === 'lg' ? 48 : size === 'sm' ? 36 : 44;
  const background = variantBackground[variant];
  const color = variantColor[variant];
  const border = variantBorder[variant];
  const spinnerColor = variant === 'primary' || variant === 'danger' ? 'var(--accent-contrast)' : 'var(--fg)';
  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        width: fullWidth ? '100%' : 'auto',
        height,
        padding: '0 16px',
        borderRadius: 12,
        border: `1px solid ${border}`,
        background,
        color,
        fontWeight: 600,
        fontSize: size === 'lg' ? 15 : 14,
        cursor: disabled || loading ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {loading ? <span style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid', borderColor: spinnerColor, borderTopColor: spinnerColor, display: 'inline-block' }} /> : leftIcon}
      <span>{loading && loadingText ? loadingText : children}</span>
      {rightIcon}
    </button>
  );
}

export interface TirbeoIconButtonProps {
  icon: ReactNode;
  label: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  onClick?: () => void;
}

export function TirbeoIconButton({ icon, label, variant = 'ghost', size = 'md', disabled = false, onClick }: TirbeoIconButtonProps) {
  const box = size === 'lg' ? 48 : size === 'sm' ? 36 : 40;
  const border = variant === 'primary' ? 'transparent' : 'var(--border)';
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      style={{ width: box, height: box, borderRadius: 12, border: `1px solid ${border}`, background: variant === 'primary' ? 'var(--accent)' : 'var(--surface-2)', color: 'var(--fg)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1 }}
    >
      {icon}
    </button>
  );
}

export interface TirbeoSocialButtonProps {
  provider: 'google' | 'github' | 'discord';
  onClick?: () => void;
  loading?: boolean;
}

export function TirbeoSocialButton({ provider, onClick, loading = false }: TirbeoSocialButtonProps) {
  const bg = provider === 'google' ? '#DB4437' : provider === 'github' ? '#24292F' : '#5865F2';
  const fg = '#ffffff';
  const label = provider === 'google' ? 'G' : provider === 'github' ? 'GitHub' : 'Discord';
  const height = 46;
  const bg2 = provider === 'google' ? '#C7372B' : provider === 'github' ? '#3D444D' : '#4752C4';
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      style={{ width: '100%', height, borderRadius: 12, border: '1px solid var(--border)', background: bg, color: fg, fontWeight: 600, fontSize: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: loading ? 'not-allowed' : 'pointer' }}
    >
      {loading ? <span style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid', borderColor: fg, borderTopColor: fg, display: 'inline-block' }} /> : null}
      <span style={{ width: 20, textAlign: 'center', fontWeight: 700 }}>{label}</span>
    </button>
  );
}

export interface TirbeoLoadingButtonProps {
  loading: boolean;
  children?: ReactNode;
  loadingText?: string;
  disabled?: boolean;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'link';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

export function TirbeoLoadingButton({ loading, children, loadingText, disabled = false, onClick, variant = 'primary', size = 'md', fullWidth = false }: TirbeoLoadingButtonProps) {
  return <TirbeoButton variant={variant} size={size} fullWidth={fullWidth} loading={loading} disabled={disabled} onClick={onClick} loadingText={loadingText}>{children}</TirbeoButton>;
}

export interface TirbeoFollowButtonProps {
  userId?: string;
  following?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onChange?: (following: boolean) => void;
  disabled?: boolean;
}

export function TirbeoFollowButton({ userId, following = false, size = 'md', onChange, disabled = false }: TirbeoFollowButtonProps) {
  const height = size === 'lg' ? 46 : size === 'sm' ? 32 : 38;
  const handle = () => { if (disabled) return; onChange?.(!following); };
  return (
    <button type="button" disabled={disabled} onClick={handle} style={{ height, padding: '0 14px', borderRadius: 999, border: `1px solid ${following ? 'var(--border)' : 'transparent'}`, background: following ? 'var(--surface-2)' : 'var(--accent)', color: following ? 'var(--fg)' : 'var(--accent-contrast)', fontWeight: 600, fontSize: 13, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1 }}>
      {following ? 'Following' : 'Follow'}
    </button>
  );
}

export interface TirbeoLikeButtonProps {
  postId?: string;
  liked?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onChange?: (liked: boolean) => void;
  disabled?: boolean;
}

export function TirbeoLikeButton({ postId, liked = false, size = 'md', onChange, disabled = false }: TirbeoLikeButtonProps) {
  const height = size === 'lg' ? 44 : size === 'sm' ? 32 : 38;
  const handle = () => { if (disabled) return; onChange?.(!liked); };
  const [count] = useState(0);
  return (
    <button type="button" disabled={disabled} onClick={handle} aria-pressed={liked} style={{ height, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 12px', borderRadius: 999, border: `1px solid ${liked ? 'var(--accent)' : 'var(--border)'}`, background: liked ? 'var(--accent-soft)' : 'var(--surface-2)', color: 'var(--fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill={liked ? 'var(--accent)' : 'none'} stroke="var(--fg)" strokeWidth="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>
      <span>{count}</span>
    </button>
  );
}

export interface TirbeoBookmarkButtonProps {
  postId?: string;
  saved?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onChange?: (saved: boolean) => void;
  disabled?: boolean;
}

export function TirbeoBookmarkButton({ postId, saved = false, size = 'md', onChange, disabled = false }: TirbeoBookmarkButtonProps) {
  const height = size === 'lg' ? 44 : size === 'sm' ? 32 : 38;
  const handle = () => { if (disabled) return; onChange?.(!saved); };
  return (
    <button type="button" disabled={disabled} onClick={handle} aria-pressed={saved} style={{ height, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 12px', borderRadius: 999, border: `1px solid ${saved ? 'var(--accent)' : 'var(--border)'}`, background: saved ? 'var(--accent-soft)' : 'var(--surface-2)', color: 'var(--fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--fg)" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" /></svg>
      <span>{saved ? 'Saved' : 'Save'}</span>
    </button>
  );
}

export interface TirbeoShareButtonProps {
  postId?: string;
  onShare?: () => void;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}

export function TirbeoShareButton({ postId, onShare, size = 'md', disabled = false }: TirbeoShareButtonProps) {
  const height = size === 'lg' ? 44 : size === 'sm' ? 32 : 38;
  return (
    <button type="button" disabled={disabled} onClick={onShare} style={{ height, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 12px', borderRadius: 999, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--fg)" strokeWidth="2"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" x2="12" y1="2" y2="15" /></svg>
      <span>Share</span>
    </button>
  );
}

export interface TirbeoButtonGroupProps {
  buttons: Array<{ id: string; label: ReactNode; onClick?: () => void; disabled?: boolean }>;
  direction?: 'horizontal' | 'vertical';
  size?: 'sm' | 'md' | 'lg';
}

export function TirbeoButtonGroup({ buttons, direction = 'horizontal', size = 'md' }: TirbeoButtonGroupProps) {
  const horizontal = direction === 'horizontal';
  return (
    <div style={{ display: 'flex', flexDirection: horizontal ? 'row' : 'column', gap: 8, width: horizontal ? '100%' : 'auto' }}>
      {buttons.map((b) => (
        <button key={b.id} type="button" disabled={b.disabled} onClick={b.onClick} style={{ flex: horizontal ? 1 : undefined, height: size === 'lg' ? 48 : size === 'sm' ? 36 : 44, padding: '0 16px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 600, fontSize: 14, cursor: b.disabled ? 'not-allowed' : 'pointer', opacity: b.disabled ? 0.5 : 1, width: horizontal ? 'auto' : '100%' }}>
          {b.label}
        </button>
      ))}
    </div>
  );
}

export interface TirbeoSplitButtonProps {
  label?: string;
  onClick?: () => void;
  actions: Array<{ id: string; label: string; onSelect?: () => void }>;
}

export function TirbeoSplitButton({ label, onClick, actions }: TirbeoSplitButtonProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useOutsideClick([ref], () => setOpen(false));
  useEscape(() => setOpen(false), open);
  return (
    <div ref={ref} style={{ display: 'inline-flex', position: 'relative' }}>
      <button type="button" onClick={onClick} style={{ height: 46, padding: '0 16px', borderRadius: '12px 0 0 12px', border: '1px solid var(--border)', borderRight: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 600, cursor: 'pointer' }}>{label}</button>
      <button type="button" aria-label="Menu" onClick={() => setOpen(true)} style={{ height: 46, padding: '0 12px', borderRadius: '0 12px 12px 0', border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--fg)', cursor: 'pointer' }}>▾</button>
      {open ? (
        <div style={{ position: 'absolute', top: '100%', left: 0, zIndex: 80, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 12, padding: 6, minWidth: 180, boxShadow: '0 24px 60px -12px rgba(0,0,0,0.45)' }}>
          {actions.map((a) => (
            <button key={a.id} type="button" onClick={() => { setOpen(false); a.onSelect?.(); }} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '8px 10px', borderRadius: 8, border: 0, background: 'transparent', color: 'var(--fg)', cursor: 'pointer' }}>{a.label}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export interface TirbeoFloatingButtonProps {
  icon: ReactNode;
  label?: string;
  onClick?: () => void;
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  size?: 'sm' | 'md' | 'lg';
}

export function TirbeoFloatingButton({ icon, label, onClick, position = 'bottom-right', size = 'md' }: TirbeoFloatingButtonProps) {
  const sizePx = size === 'lg' ? 56 : size === 'sm' ? 44 : 52;
  const pos: React.CSSProperties = position === 'bottom-right' ? { position: 'fixed', right: 24, bottom: 24, zIndex: 70 } : position === 'bottom-left' ? { position: 'fixed', left: 24, bottom: 24, zIndex: 70 } : position === 'top-right' ? { position: 'fixed', right: 24, top: 24, zIndex: 70 } : { position: 'fixed', left: 24, top: 24, zIndex: 70 };
  return <button type="button" aria-label={label} onClick={onClick} style={{ ...pos, width: sizePx, height: sizePx, borderRadius: 999, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 16px 40px -8px rgba(0,0,0,0.45)' }}>{icon}</button>;
}

export interface TirbeoCopyButtonProps {
  value: string;
  label?: string;
  onCopied?: () => void;
  size?: 'sm' | 'md' | 'lg';
}

export function TirbeoCopyButton({ value, label = 'Copy', onCopied, size = 'md' }: TirbeoCopyButtonProps) {
  const height = size === 'lg' ? 44 : size === 'sm' ? 32 : 38;
  const [copied, setCopied] = useState(false);
  const handle = async () => {
    try { await navigator.clipboard.writeText(value); } catch { /* noop */ }
    setCopied(true);
    onCopied?.();
    setTimeout(() => setCopied(false), 1600);
  };
  return <button type="button" onClick={handle} style={{ height, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 12px', borderRadius: 999, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>{copied ? <Check className="size-4" style={{ color: 'var(--success)' }} /> : <Copy className="size-4" />}<span>{copied ? 'Copied' : label}</span></button>;
}

export interface TirbeoReactionButtonProps {
  postId?: string;
  reaction?: string;
  onChange?: (reaction: string | undefined) => void;
  disabled?: boolean;
}

export function TirbeoReactionButton({ postId, reaction, onChange, disabled = false }: TirbeoReactionButtonProps) {
  const handle = () => { if (disabled) return; onChange?.(reaction ? undefined : '❤️'); };
  const active = Boolean(reaction);
  return <button type="button" disabled={disabled} onClick={handle} aria-pressed={active} style={{ height: 38, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 12px', borderRadius: 999, border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`, background: active ? 'var(--accent-soft)' : 'var(--surface-2)', color: 'var(--fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}><span>😀</span><span>{reaction ?? 'React'}</span></button>;
}

export interface TirbeoSubscribeButtonProps {
  subscribed?: boolean;
  label?: string;
  onChange?: (subscribed: boolean) => void;
  disabled?: boolean;
}

export function TirbeoSubscribeButton({ subscribed = false, label, onChange, disabled = false }: TirbeoSubscribeButtonProps) {
  const handle = () => { if (disabled) return; onChange?.(!subscribed); };
  return <button type="button" disabled={disabled} onClick={handle} style={{ height: 38, padding: '0 14px', borderRadius: 999, border: `1px solid ${subscribed ? 'var(--accent)' : 'var(--border)'}`, background: subscribed ? 'var(--accent-soft)' : 'var(--surface-2)', color: 'var(--fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>{subscribed ? (label ?? 'Subscribed') : (label ?? 'Subscribe')}</button>;
}

export interface TirbeoReportButtonProps {
  postId?: string;
  onReport?: () => void;
  disabled?: boolean;
}

export function TirbeoReportButton({ postId, onReport, disabled = false }: TirbeoReportButtonProps) {
  return <button type="button" disabled={disabled} onClick={onReport} style={{ height: 38, padding: '0 12px', borderRadius: 999, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>Report</button>;
}

export interface TirbeoBlockButtonProps {
  userId?: string;
  blocked?: boolean;
  onChange?: (blocked: boolean) => void;
  disabled?: boolean;
}

export function TirbeoBlockButton({ userId, blocked = false, onChange, disabled = false }: TirbeoBlockButtonProps) {
  const handle = () => { if (disabled) return; onChange?.(!blocked); };
  return <button type="button" disabled={disabled} onClick={handle} style={{ height: 38, padding: '0 12px', borderRadius: 999, border: `1px solid ${blocked ? 'var(--danger)' : 'var(--border)'}`, background: blocked ? 'color-mix(in srgb, var(--danger) 10%, transparent)' : 'var(--surface-2)', color: blocked ? 'var(--danger)' : 'var(--fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>{blocked ? 'Blocked' : 'Block'}</button>;
}
