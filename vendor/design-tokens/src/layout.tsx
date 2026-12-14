'use client';

import React, { useState } from 'react';
import type { ReactNode } from 'react';
import { useEscape, useOutsideClick } from './primitives';
import { cn } from './core';

export interface TirbeoMainProps {
  children?: ReactNode;
  sidebar?: ReactNode;
  className?: string;
}

export function TirbeoMain({ children, sidebar, className }: TirbeoMainProps) {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg)' }}>
      {sidebar}
      <main className={cn('tirbeo-main', className)} style={{ flex: 1, minWidth: 0 }}>{children}</main>
    </div>
  );
}

export interface TirbeoNavbarProps {
  brand?: ReactNode;
  links?: Array<{ label: string; href?: string }>;
  actions?: ReactNode;
  onNavigate?: (href: string) => void;
  sticky?: boolean;
}

export function TirbeoNavbar({ brand, links, actions, onNavigate, sticky = true }: TirbeoNavbarProps) {
  const style: React.CSSProperties = sticky ? { position: 'sticky', top: 0, zIndex: 60, display: 'flex', alignItems: 'center', gap: 16, padding: '12px 20px', background: 'var(--surface)', borderBottom: '1px solid var(--border)' } : { display: 'flex', alignItems: 'center', gap: 16, padding: '12px 20px', background: 'var(--surface)', borderBottom: '1px solid var(--border)' };
  const navItems = links ?? [];
  return (
    <header style={style}>
      <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--fg)' }}>{brand}</div>
      <nav style={{ display: 'flex', gap: 4, flex: 1, justifyContent: 'center' }}>
        {navItems.map((l) => (
          <button key={l.label} type="button" onClick={() => onNavigate?.(l.href ?? '#')} style={{ border: 0, background: 'transparent', padding: '8px 12px', borderRadius: 10, color: 'var(--fg)', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
            {l.label}
          </button>
        ))}
      </nav>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{actions}</div>
    </header>
  );
}

export interface TirbeoHeaderProps {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  breadcrumbs?: Array<{ label: string; href?: string }>;
}

export function TirbeoHeader({ title, subtitle, actions, breadcrumbs }: TirbeoHeaderProps) {
  const style: React.CSSProperties = { padding: '20px 24px 0' };
  const bcStyle: React.CSSProperties = { display: 'flex', gap: 6, fontSize: 12, color: 'var(--muted)', marginBottom: 8 };
  const crumbStyle: React.CSSProperties = { border: 0, background: 'transparent', padding: 0, color: 'var(--muted)', fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 };
  return (
    <div style={style}>
      {breadcrumbs && breadcrumbs.length ? <div style={bcStyle}>{breadcrumbs.map((b, i) => (<span key={b.label} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>{i > 0 ? <span style={{ color: 'var(--muted)' }}>/</span> : null}<button type="button" style={crumbStyle}>{b.label}</button></span>))}</div> : null}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          {title ? <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--fg)' }}>{title}</h1> : null}
          {subtitle ? <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--muted)' }}>{subtitle}</p> : null}
        </div>
        {actions ? <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{actions}</div> : null}
      </div>
    </div>
  );
}

export function TirbeoFooter({ children }: { children?: ReactNode }) {
  const style: React.CSSProperties = { padding: '24px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, background: 'var(--surface)' };
  return <footer style={style}>{children}</footer>;
}

export interface TirbeoSidebarProps {
  items: Array<{ id: string; label: string; icon?: ReactNode }>;
  active?: string;
  onNavigate?: (id: string) => void;
  collapsed?: boolean;
}

export function TirbeoSidebar({ items, active, onNavigate, collapsed = false }: TirbeoSidebarProps) {
  const style: React.CSSProperties = { width: collapsed ? 68 : 240, flex: 'none', borderRight: '1px solid var(--border)', background: 'var(--surface)', display: 'flex', flexDirection: 'column', gap: 2, padding: 12 };
  const navItemStyle = (isActive: boolean): React.CSSProperties => ({ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, border: 0, background: isActive ? 'var(--accent-soft)' : 'transparent', color: isActive ? 'var(--accent)' : 'var(--fg)', fontSize: 14, fontWeight: 500, cursor: 'pointer', width: '100%', textAlign: 'left' });
  const inner = collapsed ? items.map((i) => <button key={i.id} type="button" onClick={() => onNavigate?.(i.id)} aria-label={i.label} style={{ ...navItemStyle(i.id === active), justifyContent: 'center', padding: 10 }}>{i.icon}</button>) : items.map((i) => <button key={i.id} type="button" onClick={() => onNavigate?.(i.id)} style={navItemStyle(i.id === active)}>{i.icon}{i.label}</button>);
  return <aside style={style}>{inner}</aside>;
}

export interface TirbeoMobileNavProps {
  open: boolean;
  onClose?: () => void;
  items: Array<{ id: string; label: string; icon?: ReactNode }>;
  active?: string;
  onNavigate?: (id: string) => void;
}

export function TirbeoMobileNav({ open, onClose, items, active, onNavigate }: TirbeoMobileNavProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  useOutsideClick([ref], () => { if (open) onClose?.(); }, open);
  useEscape(() => { if (open) onClose?.(); }, open);
  if (!open) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => onClose?.()}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(15,18,26,0.55)' }} />
      <div ref={ref} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 91, background: 'var(--surface-2)', borderTop: '1px solid var(--border)', borderRadius: '20px 20px 0 0', padding: 12 }} onClick={(e) => e.stopPropagation()}>
        {items.map((i) => (
          <button key={i.id} type="button" onClick={() => { onNavigate?.(i.id); onClose?.(); }} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '12px', borderRadius: 12, border: 0, background: i.id === active ? 'var(--accent-soft)' : 'transparent', color: i.id === active ? 'var(--accent)' : 'var(--fg)', fontSize: 14, fontWeight: 500, cursor: 'pointer', textAlign: 'left' }}>
            {i.icon}{i.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export interface TirbeoBottomNavProps {
  open: boolean;
  onClose?: () => void;
  items: Array<{ id: string; label: string; icon?: ReactNode }>;
  active?: string;
  onNavigate?: (id: string) => void;
}

export function TirbeoBottomNav({ open, onClose, items, active, onNavigate }: TirbeoBottomNavProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  useOutsideClick([ref], () => { if (open) onClose?.(); }, open);
  useEscape(() => { if (open) onClose?.(); }, open);
  if (!open) return null;
  const style: React.CSSProperties = { position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 90, display: 'flex', background: 'var(--surface-2)', borderTop: '1px solid var(--border)' };
  const bottomItemStyle = (isActive: boolean): React.CSSProperties => ({ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '8px 0', background: 'transparent', border: 0, color: isActive ? 'var(--accent)' : 'var(--muted)', fontSize: 11, cursor: 'pointer' });
  return (
    <div ref={ref} style={style} onClick={() => onClose?.()}>
      <div style={{ display: 'flex' }}>
        {items.map((i) => (
          <button key={i.id} type="button" onClick={() => { onNavigate?.(i.id); onClose?.(); }} style={bottomItemStyle(i.id === active)}>
            {i.icon}
            <span>{i.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export interface TirbeoContainerProps { children?: ReactNode; width?: number; className?: string }
export function TirbeoContainer({ children, width = 1120 }: TirbeoContainerProps) {
  const style: React.CSSProperties = { maxWidth: width, margin: '0 auto', padding: '0 16px', width: '100%' };
  return <div style={style}>{children}</div>;
}

export interface TirbeoSectionProps { children?: ReactNode; title?: string; padded?: boolean; className?: string }
export function TirbeoSection({ children, title, padded = true }: TirbeoSectionProps) {
  const style: React.CSSProperties = { padding: padded ? '24px 0' : 0 };
  const titleStyle: React.CSSProperties = { fontSize: 18, fontWeight: 700, color: 'var(--fg)', margin: 0, padding: padded ? '0 0 12px' : 0 };
  return <section style={style}>{title ? <h2 style={titleStyle}>{title}</h2> : null}{children}</section>;
}

export interface TirbeoGridProps { cols?: 2 | 3 | 4; gap?: number; children?: ReactNode }
export function TirbeoGrid({ cols = 2, gap = 16, children }: TirbeoGridProps) {
  const gridStyle: React.CSSProperties = { display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap };
  return <div style={gridStyle}>{children}</div>;
}

export interface TirbeoFlexProps { direction?: 'row' | 'column'; gap?: number; align?: string; justify?: string; wrap?: boolean; children?: ReactNode }
export function TirbeoFlex({ direction = 'row', gap = 16, align, justify, wrap, children }: TirbeoFlexProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: direction, gap, alignItems: align as React.CSSProperties['alignItems'], justifyContent: justify as React.CSSProperties['justifyContent'], flexWrap: wrap ? 'wrap' : 'nowrap' };
  return <div style={style}>{children}</div>;
}

export interface TirbeoStackProps { gap?: number; children?: ReactNode; direction?: 'row' | 'column' }
export function TirbeoStack({ gap = 12, children, direction = 'column' }: TirbeoStackProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: direction, gap };
  return <div style={style}>{children}</div>;
}

export interface TirbeoDividerProps { orientation?: 'horizontal' | 'vertical'; spacing?: number; children?: ReactNode }
export function TirbeoDivider({ orientation = 'horizontal', spacing = 12, children }: TirbeoDividerProps) {
  const style: React.CSSProperties = orientation === 'vertical' ? { alignSelf: 'stretch', width: 1, background: 'var(--border)', margin: spacing } : { height: 1, background: 'var(--border)', margin: spacing };
  return <div style={style} />;
}

export interface TirbeoTabsItem { id: string; label: string; content?: ReactNode }
export interface TirbeoTabsProps { items: TirbeoTabsItem[]; value?: string; onChange?: (id: string) => void; defaultValue?: string; }
export function TirbeoTabs({ items, value, onChange, defaultValue }: TirbeoTabsProps) {
  const [current, setCurrent] = useState(defaultValue ?? items[0]?.id ?? '');
  const currentValue = value ?? current;
  const set = (id: string) => { if (value === undefined) setCurrent(id); onChange?.(id); };
  const active = items.find((i) => i.id === currentValue);
  const tabStyle = (isActive: boolean): React.CSSProperties => ({ padding: '10px 14px', borderRadius: 10, border: 0, background: isActive ? 'var(--accent-soft)' : 'transparent', color: isActive ? 'var(--accent)' : 'var(--fg)', fontWeight: 600, fontSize: 14, cursor: 'pointer' });
  return (
    <div>
      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--border)', marginBottom: 12 }}>
        {items.map((i) => <button key={i.id} type="button" onClick={() => set(i.id)} style={tabStyle(i.id === currentValue)}>{i.label}</button>)}
      </div>
      <div>{active?.content}</div>
    </div>
  );
}

export interface TirbeoBreadcrumbItem { label: string; href?: string }
export interface TirbeoBreadcrumbProps { items: TirbeoBreadcrumbItem[]; onNavigate?: (href: string) => void }
export function TirbeoBreadcrumb({ items, onNavigate }: TirbeoBreadcrumbProps) {
  const style: React.CSSProperties = { display: 'flex', gap: 6, fontSize: 12, color: 'var(--muted)', alignItems: 'center' };
  const crumbStyle: React.CSSProperties = { border: 0, background: 'transparent', padding: 0, color: 'var(--muted)', fontSize: 12, cursor: 'pointer' };
  const navBtn = (href?: string) => () => { if (href) onNavigate?.(href); };
  return (
    <nav style={style}>
      {items.map((b, i) => (
        <React.Fragment key={b.label}>
          {i > 0 ? <span style={{ color: 'var(--muted)' }}>/</span> : null}
          <button type="button" style={crumbStyle} onClick={navBtn(b.href)}>{b.label}</button>
        </React.Fragment>
      ))}
    </nav>
  );
}

export interface TirbeoPaginationProps { page?: number; pageCount?: number; onChange?: (page: number) => void }
export function TirbeoPagination({ page = 1, pageCount = 1, onChange }: TirbeoPaginationProps) {
  const style: React.CSSProperties = { display: 'flex', gap: 6, alignItems: 'center' };
  const btnStyle = (disabled: boolean): React.CSSProperties => ({ minWidth: 36, height: 36, borderRadius: 10, border: '1px solid var(--border)', background: disabled ? 'var(--surface)' : 'var(--surface-2)', color: disabled ? 'var(--muted)' : 'var(--fg)', fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer' });
  return (
    <div style={style}>
      <button type="button" disabled={page <= 1} onClick={() => onChange?.(page - 1)} style={btnStyle(page <= 1)}>‹</button>
      <span style={{ fontSize: 13, color: 'var(--fg)', padding: '0 8px' }}>{page} / {pageCount}</span>
      <button type="button" disabled={page >= pageCount} onClick={() => onChange?.(page + 1)} style={btnStyle(page >= pageCount)}>›</button>
    </div>
  );
}

export interface TirbeoStepperProps { steps: Array<{ id: string; label: string }>; current: number; onChange?: (step: number) => void }
export function TirbeoStepper({ steps, current, onChange }: TirbeoStepperProps) {
  const style: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 0 };
  const itemStyle = (i: number): React.CSSProperties => ({ display: 'flex', alignItems: 'center', gap: 8 });
  const dotStyle = (i: number): React.CSSProperties => ({ width: 28, height: 28, borderRadius: '50%', background: i <= current ? 'var(--accent)' : 'var(--surface-2)', color: i <= current ? 'var(--accent-contrast)' : 'var(--muted)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 });
  const items = steps.map((s, i) => (
    <React.Fragment key={s.id}>
      <div style={itemStyle(i)}><span style={dotStyle(i)}>{i + 1}</span><span style={{ fontSize: 13, color: i <= current ? 'var(--fg)' : 'var(--muted)' }}>{s.label}</span></div>
      {i < steps.length - 1 ? <div style={{ flex: 1, height: 2, background: i <= current ? 'var(--accent)' : 'var(--border)', margin: '0 8px' }} /> : null}
    </React.Fragment>
  ));
  return <div style={style}>{items}</div>;
}

export interface TirbeoScrollAreaProps { children?: ReactNode; height?: number | string }
export function TirbeoScrollArea({ children, height = '100%' }: TirbeoScrollAreaProps) {
  const style: React.CSSProperties = { overflowY: 'auto', height, borderRadius: 16, border: '1px solid var(--border)', background: 'var(--surface)' };
  return <div style={style}>{children}</div>;
}
