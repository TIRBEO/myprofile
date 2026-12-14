'use client';

import React from 'react';
import type { ReactNode } from 'react';
import { Check, CircleAlert } from './react';
import { TirbeoButton } from './buttons';

export interface TirbeoProfileUser {
  id: string;
  username: string;
  displayName?: string;
  avatar?: string;
  cover?: string;
  bio?: string;
  verified?: boolean;
}

export interface TirbeoProfileStats { followers?: number; following?: number; posts?: number }

export function TirbeoAvatarGroup({ users, size = 28 }: { users: TirbeoProfileUser[]; size?: number }) {
  const style: React.CSSProperties = { display: 'flex', alignItems: 'center' };
  const itemStyle: React.CSSProperties = { marginLeft: -8, borderRadius: '50%', border: '2px solid var(--bg)' };
  const first = users[0];
  const rest = users.slice(1);
  const render = (u: TirbeoProfileUser, key?: string) => (
    <span key={key ?? u.id} style={{ ...itemStyle, width: size, height: size, borderRadius: '50%', background: 'var(--surface-2)', border: '2px solid var(--bg)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      {(u.displayName ?? u.username).slice(0, 1).toUpperCase()}
    </span>
  );
  return (
    <span style={style}>
      {first ? render(first, first.id) : null}
      {rest.map((u) => render(u, u.id))}
    </span>
  );
}

export interface TirbeoProfileHeaderProps { user?: TirbeoProfileUser; stats?: TirbeoProfileStats; onEdit?: () => void; }
export function TirbeoProfileHeader({ user, stats, onEdit }: TirbeoProfileHeaderProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 };
  const coverStyle: React.CSSProperties = { height: 120, borderRadius: 14, background: 'var(--surface)' };
  const avatarRowStyle: React.CSSProperties = { display: 'flex', alignItems: 'flex-end', gap: 12 };
  const avatarStyle: React.CSSProperties = { width: 72, height: 72, borderRadius: '50%', background: 'var(--surface-2)', border: '3px solid var(--surface-2)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, fontWeight: 700, color: 'var(--fg)' };
  const infoStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4 };
  const nameStyle: React.CSSProperties = { fontSize: 20, fontWeight: 700, color: 'var(--fg)' };
  const handleStyle: React.CSSProperties = { fontSize: 13, color: 'var(--muted)' };
  const bioStyle: React.CSSProperties = { fontSize: 13, color: 'var(--fg)' };
  const statsStyle: React.CSSProperties = { display: 'flex', gap: 16, fontSize: 13, color: 'var(--muted)' };
  const statStyle: React.CSSProperties = { display: 'inline-flex', gap: 4 };
  return (
    <div style={panelStyle}>
      <div style={coverStyle} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={avatarRowStyle}>
          <span style={avatarStyle}>{(user?.displayName ?? user?.username ?? '?').slice(0, 1).toUpperCase()}</span>
          <div style={infoStyle}>
            <span style={nameStyle}>{user?.displayName ?? user?.username}</span>
            <span style={handleStyle}>@{user?.username}</span>
            {user?.bio ? <span style={bioStyle}>{user.bio}</span> : null}
          </div>
          {onEdit ? <div style={{ marginLeft: 'auto' }}><TirbeoButton onClick={onEdit}>Edit profile</TirbeoButton></div> : null}
        </div>
        {stats ? <div style={statsStyle}><span style={statStyle}><strong>{stats.followers ?? 0}</strong> followers</span><span style={statStyle}><strong>{stats.following ?? 0}</strong> following</span><span style={statStyle}><strong>{stats.posts ?? 0}</strong> posts</span></div> : null}
      </div>
    </div>
  );
}

export interface TirbeoProfileEditorProps { userId?: string; onSave?: (values: Record<string, string>) => void; saving?: boolean; }
export function TirbeoProfileEditor({ userId, onSave, saving = false }: TirbeoProfileEditorProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 };
  const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 };
  const inputStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 };
  const saveStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer' };
  const handleSave = () => { onSave?.({}); };
  return (
    <div style={panelStyle}>
      <div style={fieldStyle}><label className="tb-label">Display name</label><input className="tb-control" defaultValue={userId ?? ''} style={inputStyle} /></div>
      <div style={fieldStyle}><label className="tb-label">Bio</label><textarea className="tb-control" defaultValue="" style={{ ...inputStyle, height: 'auto', padding: 12 }} /></div>
      <div><TirbeoButton onClick={handleSave} loading={saving}>Save changes</TirbeoButton></div>
    </div>
  );
}

export interface TirbeoProfileStatsProps { followers?: number; following?: number; posts?: number; likes?: number; }
export function TirbeoProfileStats({ followers, following, posts, likes }: TirbeoProfileStatsProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', gap: 16, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 };
  const statStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 2 };
  const valueStyle: React.CSSProperties = { fontSize: 18, fontWeight: 700, color: 'var(--fg)' };
  const labelStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  return (
    <div style={panelStyle}>
      <div style={statStyle}><span style={valueStyle}>{followers ?? 0}</span><span style={labelStyle}>Followers</span></div>
      <div style={statStyle}><span style={valueStyle}>{following ?? 0}</span><span style={labelStyle}>Following</span></div>
      <div style={statStyle}><span style={valueStyle}>{posts ?? 0}</span><span style={labelStyle}>Posts</span></div>
      <div style={statStyle}><span style={valueStyle}>{likes ?? 0}</span><span style={labelStyle}>Likes</span></div>
    </div>
  );
}

export interface TirbeoProfileTabsProps { tabs: Array<{ id: string; label: string; content?: ReactNode }>; value?: string; onChange?: (id: string) => void; defaultValue?: string; }
export function TirbeoProfileTabs({ tabs, value, onChange, defaultValue }: TirbeoProfileTabsProps) {
  const [current, setCurrent] = React.useState(defaultValue ?? tabs[0]?.id ?? '');
  const currentValue = value ?? current;
  const set = (id: string) => { if (value === undefined) setCurrent(id); onChange?.(id); };
  const active = tabs.find((t) => t.id === currentValue);
  const tabStyle = (isActive: boolean): React.CSSProperties => ({ padding: '10px 14px', borderRadius: 10, border: 0, background: isActive ? 'var(--accent-soft)' : 'transparent', color: isActive ? 'var(--accent)' : 'var(--fg)', fontWeight: 600, fontSize: 14, cursor: 'pointer' });
  const barStyle: React.CSSProperties = { display: 'flex', gap: 4, borderBottom: '1px solid var(--border)', marginBottom: 12 };
  const contentStyle: React.CSSProperties = { paddingTop: 12 };
  return (
    <div>
      <div style={barStyle}>{tabs.map((t) => <button key={t.id} type="button" onClick={() => set(t.id)} style={tabStyle(t.id === currentValue)}>{t.label}</button>)}</div>
      <div style={contentStyle}>{active?.content}</div>
    </div>
  );
}

export interface TirbeoProfileAvatarProps { userId?: string; onChange?: (file: File) => void; disabled?: boolean; }
export function TirbeoProfileAvatar({ userId, onChange, disabled = false }: TirbeoProfileAvatarProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const handle = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f) onChange?.(f); e.target.value = ''; };
  const boxStyle: React.CSSProperties = { width: 96, height: 96, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: disabled ? 'not-allowed' : 'pointer', overflow: 'hidden' };
  const labelStyle: React.CSSProperties = { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.35)', color: '#fff', fontSize: 12, fontWeight: 600 };
  const AvatarWrap: React.FC = () => <div style={boxStyle}><span style={{ fontSize: 30, fontWeight: 700, color: 'var(--fg)' }}>{(userId ?? '?').slice(0, 1).toUpperCase()}</span><span style={labelStyle}>Change</span><input ref={inputRef} type="file" accept="image/*" hidden onChange={handle} disabled={disabled} /></div>;
  return <div style={{ position: 'relative' }}><AvatarWrap /></div>;
}

export interface TirbeoCoverUploadProps { onChange?: (file: File) => void; disabled?: boolean; }
export function TirbeoCoverUpload({ onChange, disabled = false }: TirbeoCoverUploadProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const handle = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f) onChange?.(f); e.target.value = ''; };
  const boxStyle: React.CSSProperties = { height: 140, borderRadius: 14, background: 'var(--surface)', border: '1px dashed var(--border-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 13, cursor: disabled ? 'not-allowed' : 'pointer' };
  const handlePick = (e: React.MouseEvent) => { if (disabled) return; e.stopPropagation(); inputRef.current?.click(); };
  return (
    <div style={boxStyle} onClick={handlePick}>
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={handle} disabled={disabled} />
      <span>Upload cover</span>
    </div>
  );
}

export interface TirbeoAccountSettingsProps { onSave?: (values: Record<string, string>) => void; saving?: boolean; }
export function TirbeoAccountSettings({ onSave, saving = false }: TirbeoAccountSettingsProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 };
  const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 };
  const inputStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 };
  const saveStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer' };
  const handleSave = () => { onSave?.({}); };
  return (
    <div style={panelStyle}>
      <div style={fieldStyle}><label className="tb-label">Email</label><input className="tb-control" defaultValue="" style={inputStyle} /></div>
      <div style={fieldStyle}><label className="tb-label">Display name</label><input className="tb-control" defaultValue="" style={inputStyle} /></div>
      <div><TirbeoButton onClick={handleSave} loading={saving}>Save settings</TirbeoButton></div>
    </div>
  );
}

export interface TirbeoPrivacySettingsProps { onSave?: (values: Record<string, string>) => void; saving?: boolean; }
export function TirbeoPrivacySettings({ onSave, saving = false }: TirbeoPrivacySettingsProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 };
  const saveStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer' };
  const handleSave = () => { onSave?.({}); };
  const toggles: Array<{ id: string; label: string; checked: boolean }> = [
    { id: 'private', label: 'Private account', checked: true },
    { id: 'incognito', label: 'Incognito browsing', checked: false },
    { id: 'readReceipts', label: 'Read receipts', checked: true },
  ];
  return (
    <div style={panelStyle}>
      {toggles.map((t) => <div key={t.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><span style={{ fontSize: 14, color: 'var(--fg)' }}>{t.label}</span><span>{t.checked ? 'On' : 'Off'}</span></div>)}
      <div><TirbeoButton onClick={handleSave} loading={saving}>Save privacy</TirbeoButton></div>
    </div>
  );
}

export interface TirbeoSecuritySettingsProps { onSave?: (values: Record<string, string>) => void; saving?: boolean; }
export function TirbeoSecuritySettings({ onSave, saving = false }: TirbeoSecuritySettingsProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 };
  const saveStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer' };
  const handleSave = () => { onSave?.({}); };
  return (
    <div style={panelStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><CircleAlert size={16} style={{ color: 'var(--danger)' }} /><span style={{ fontSize: 14, color: 'var(--fg)' }}>Two-factor authentication</span></div>
      <div><TirbeoButton onClick={handleSave} loading={saving}>Save security</TirbeoButton></div>
    </div>
  );
}

export interface TirbeoBlockedUsersProps { users?: Array<TirbeoProfileUser>; onUnblock?: (id: string) => void; }
export function TirbeoBlockedUsers({ users = [], onUnblock }: TirbeoBlockedUsersProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 20, display: 'flex', flexDirection: 'column', gap: 10 };
  const itemStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, background: 'var(--surface)' };
  const nameStyle: React.CSSProperties = { fontSize: 14, fontWeight: 600, color: 'var(--fg)' };
  const handleStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const unblockStyle: React.CSSProperties = { height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--fg)', fontSize: 12, fontWeight: 600, cursor: 'pointer' };
  return (
    <div style={panelStyle}>
      {users.map((u) => (
        <div key={u.id} style={itemStyle}>
          <span style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: 'var(--fg)' }}>{(u.displayName ?? u.username).slice(0, 1).toUpperCase()}</span>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <span style={nameStyle}>{u.displayName ?? u.username}</span>
            <span style={handleStyle}>@{u.username}</span>
          </div>
          <button type="button" style={unblockStyle} onClick={() => onUnblock?.(u.id)}>Unblock</button>
        </div>
      ))}
    </div>
  );
}

export interface TirbeoSocialLinksProps { links?: Array<{ id: string; label: string; url: string }>; onChange?: (links: Array<{ id: string; label: string; url: string }>) => void; }
export function TirbeoSocialLinks({ links = [], onChange }: TirbeoSocialLinksProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 };
  const rowStyle: React.CSSProperties = { display: 'flex', gap: 8 };
  const inputStyle: React.CSSProperties = { flex: 1, height: 42, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 };
  const addStyle: React.CSSProperties = { height: 42, padding: '0 12px', borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 600, cursor: 'pointer' };
  const removeStyle: React.CSSProperties = { height: 42, padding: '0 10px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontWeight: 600, cursor: 'pointer' };
  const update = (id: string, patch: Partial<{ label: string; url: string }>) => { onChange?.(links.map((l) => (l.id === id ? { ...l, ...patch } : l))); };
  return (
    <div style={panelStyle}>
      {links.map((l) => (
        <div key={l.id} style={rowStyle}>
          <input className="tb-control" defaultValue={l.label} onChange={(e) => update(l.id, { label: e.target.value })} style={inputStyle} placeholder="Label" />
          <input className="tb-control" defaultValue={l.url} onChange={(e) => update(l.id, { url: e.target.value })} style={inputStyle} placeholder="https://…" />
          <button type="button" style={removeStyle} onClick={() => onChange?.(links.filter((x) => x.id !== l.id))}>✕</button>
        </div>
      ))}
      <div><button type="button" style={addStyle} onClick={() => onChange?.([...links, { id: `l${Date.now()}`, label: '', url: '' }])}>Add link</button></div>
    </div>
  );
}

export interface TirbeoVerificationBadgeProps { verified?: boolean; provider?: string; size?: number; }
export function TirbeoVerificationBadge({ verified = false, provider, size = 16 }: TirbeoVerificationBadgeProps) {
  const style: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4 };
  const badgeStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: verified ? 'var(--accent)' : 'var(--surface-2)', color: verified ? 'var(--accent-contrast)' : 'var(--muted)', width: size, height: size };
  return (
    <span style={style} title={verified ? `Verified via ${provider ?? 'official'}` : 'Unverified'}>
      <svg viewBox="0 0 24 24" width={size} height={size} fill={verified ? 'var(--accent)' : 'none'} stroke={verified ? 'var(--accent-contrast)' : 'var(--muted)'} strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
    </span>
  );
}

export interface TirbeoMutedUser {
  id: string;
  name?: string;
  username?: string;
}

export interface TirbeoMutedUsersProps {
  users?: TirbeoMutedUser[];
}

export function TirbeoMutedUsers({ users = [] }: TirbeoMutedUsersProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const itemStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)' };
  const nameStyle: React.CSSProperties = { fontSize: 14, fontWeight: 600, color: 'var(--fg)' };
  const handleStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const unmuteStyle: React.CSSProperties = { height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--fg)', fontSize: 12, fontWeight: 700, cursor: 'pointer' };
  const avatarStyle: React.CSSProperties = { width: 34, height: 34, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: 'var(--fg)' };
  return (
    <div style={style}>
      {users.map((u) => (
        <div key={u.id} style={itemStyle}>
          <span style={avatarStyle}>{(u.name ?? u.username ?? 'U').slice(0, 1).toUpperCase()}</span>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <span style={nameStyle}>{u.name ?? u.username}</span>
            <span style={handleStyle}>@{u.username ?? u.id}</span>
          </div>
          <button type="button" style={unmuteStyle} onClick={() => {}}>Unmute</button>
        </div>
      ))}
    </div>
  );
}
