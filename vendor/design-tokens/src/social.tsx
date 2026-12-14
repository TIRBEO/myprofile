'use client';

import React, { useState } from 'react';
import type { ReactNode } from 'react';
import { Check, CircleAlert, Info, X } from './react';
import { TirbeoAvatarGroup } from './profile';
import { TirbeoFollowButton } from './buttons';
import { TirbeoReportButton } from './buttons';
import { TirbeoShareButton } from './buttons';
import { TirbeoLikeButton } from './buttons';
import { TirbeoBookmarkButton } from './buttons';
import { TirbeoButton } from './buttons';
import { TirbeoModal } from './overlays';

export interface TirbeoUser {
  id: string;
  username: string;
  displayName?: string;
  avatar?: string;
  bio?: string;
  verified?: boolean;
}

export interface TirbeoPost {
  id: string;
  author: TirbeoUser;
  content: string;
  createdAt?: string;
  likes?: number;
  comments?: number;
  shares?: number;
}

export interface TirbeoComment {
  id: string;
  author: TirbeoUser;
  content: string;
  createdAt?: string;
}

export function TirbeoUserAvatar({ user, size = 40 }: { user: TirbeoUser; size?: number }) {
  const style: React.CSSProperties = { width: size, height: size, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.4, color: 'var(--fg)', fontWeight: 700, flex: 'none' };
  return <span style={style}>{(user.displayName ?? user.username).slice(0, 1).toUpperCase()}</span>;
}

export interface TirbeoPostCardProps { post: TirbeoPost; onLike?: (id: string) => void; onComment?: (id: string) => void; onShare?: (id: string) => void; onSave?: (id: string) => void; }
export function TirbeoPostCard({ post, onLike, onComment, onShare, onSave }: TirbeoPostCardProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 };
  const authorStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10 };
  const authorNameStyle: React.CSSProperties = { fontSize: 14, fontWeight: 700, color: 'var(--fg)' };
  const timeStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const contentStyle: React.CSSProperties = { fontSize: 14, color: 'var(--fg)', lineHeight: 1.5 };
  const actionsStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 4, borderTop: '1px solid var(--border)', paddingTop: 10 };
  const actionBtn: React.CSSProperties = { flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 38, borderRadius: 12, border: 0, background: 'transparent', color: 'var(--muted)', fontSize: 13, fontWeight: 600, cursor: 'pointer' };
  const iconWrap: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center' };
  return (
    <article style={panelStyle}>
      <div style={authorStyle}>
        <span style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--fg)', fontSize: 16 }}>{(post.author.displayName ?? post.author.username).slice(0, 1).toUpperCase()}</span>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={authorNameStyle}>{post.author.displayName ?? post.author.username}</span>
          <span style={timeStyle}>{post.createdAt ?? 'now'}</span>
        </div>
        {post.author.verified ? <Check size={16} style={{ color: 'var(--accent)', marginLeft: 'auto' }} /> : null}
      </div>
      <div style={contentStyle}>{post.content}</div>
      <div style={actionsStyle}>
        <button type="button" style={actionBtn} onClick={() => onLike?.(post.id)}><span style={iconWrap}>❤️</span><span>{post.likes ?? 0}</span></button>
        <button type="button" style={actionBtn} onClick={() => onComment?.(post.id)}><span style={iconWrap}>💬</span><span>{post.comments ?? 0}</span></button>
        <button type="button" style={actionBtn} onClick={() => onShare?.(post.id)}><span style={iconWrap}>↗</span><span>{post.shares ?? 0}</span></button>
        <button type="button" style={actionBtn} onClick={() => onSave?.(post.id)}><span style={iconWrap}>🔖</span><span>{onSave ? 'Save' : 'Save'}</span></button>
      </div>
    </article>
  );
}

export interface TirbeoPostComposerProps {
  author: TirbeoUser;
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  submitting?: boolean;
}

export function TirbeoPostComposer({ author, value, onChange, onSubmit, submitting = false }: TirbeoPostComposerProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 };
  const inputStyle: React.CSSProperties = { width: '100%', minHeight: 90, resize: 'none', borderRadius: 14, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: 12, fontSize: 14 };
  const actionsStyle: React.CSSProperties = { display: 'flex', justifyContent: 'flex-end', gap: 8 };
  const sendStyle: React.CSSProperties = { height: 40, padding: '0 16px', borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 600, cursor: submitting ? 'not-allowed' : 'pointer', opacity: submitting ? 0.6 : 1 };
  return (
    <div style={panelStyle}>
      <div style={{ display: 'flex', gap: 10 }}>
        <span style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--fg)' }}>{(author.displayName ?? author.username).slice(0, 1).toUpperCase()}</span>
        <textarea style={inputStyle} value={value} onChange={(e) => onChange(e.target.value)} placeholder="What's happening?" />
      </div>
      <div style={actionsStyle}>
        <TirbeoButton type="button" onClick={onSubmit} loading={submitting}>Post</TirbeoButton>
      </div>
    </div>
  );
}

export interface TirbeoCommentProps { comment: TirbeoComment; onReply?: (id: string) => void; }
export function TirbeoComment({ comment, onReply }: TirbeoCommentProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 16, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 };
  const authorStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8 };
  const authorNameStyle: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: 'var(--fg)' };
  const contentStyle: React.CSSProperties = { fontSize: 14, color: 'var(--fg)' };
  const replyStyle: React.CSSProperties = { alignSelf: 'flex-start', border: 0, background: 'transparent', color: 'var(--accent)', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: 4 };
  return (
    <div style={panelStyle}>
      <div style={authorStyle}>
        <span style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: 'var(--fg)' }}>{(comment.author.displayName ?? comment.author.username).slice(0, 1).toUpperCase()}</span>
        <span style={authorNameStyle}>{comment.author.displayName ?? comment.author.username}</span>
        <span style={{ ...authorStyle, marginLeft: 'auto' }}><button type="button" style={replyStyle} onClick={() => onReply?.(comment.id)}>Reply</button></span>
      </div>
      <div style={contentStyle}>{comment.content}</div>
    </div>
  );
}

export interface TirbeoUserCardProps { user: TirbeoUser; onFollow?: (id: string) => void; following?: boolean; }
export function TirbeoUserCard({ user, onFollow, following = false }: TirbeoUserCardProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' };
  const headerStyle: React.CSSProperties = { display: 'flex', gap: 12, alignItems: 'center' };
  const nameStyle: React.CSSProperties = { fontSize: 15, fontWeight: 700, color: 'var(--fg)' };
  const bioStyle: React.CSSProperties = { fontSize: 13, color: 'var(--muted)' };
  const actionsStyle: React.CSSProperties = { display: 'flex', gap: 8 };
  return (
    <div style={panelStyle}>
      <div style={headerStyle}>
        <span style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700, color: 'var(--fg)' }}>{(user.displayName ?? user.username).slice(0, 1).toUpperCase()}</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={nameStyle}>{user.displayName ?? user.username}</span>
          <span style={bioStyle}>@{user.username}</span>
        </div>
        {user.verified ? <Check size={16} style={{ color: 'var(--accent)', marginLeft: 'auto' }} /> : null}
      </div>
      {user.bio ? <div style={bioStyle}>{user.bio}</div> : null}
      <div style={actionsStyle}><TirbeoFollowButton userId={user.id} following={following} onChange={() => onFollow?.(user.id)} /></div>
    </div>
  );
}

export interface TirbeoPostActionsProps {
  postId: string;
  liked?: boolean;
  saved?: boolean;
  onLike?: (id: string) => void;
  onSave?: (id: string) => void;
  onShare?: (id: string) => void;
  onReport?: (id: string) => void;
}

export function TirbeoPostActions({ postId, liked, saved, onLike, onSave, onShare, onReport }: TirbeoPostActionsProps) {
  const style: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 4 };
  const actionBtn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, height: 38, padding: '0 12px', borderRadius: 999, border: `1px solid ${liked ? 'var(--accent)' : 'var(--border)'}`, background: liked ? 'var(--accent-soft)' : 'var(--surface-2)', color: 'var(--fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' };
  return (
    <div style={style}>
      <button type="button" style={actionBtn} onClick={() => onLike?.(postId)} aria-pressed={liked}><span>❤️</span><span>{liked ? 'Liked' : 'Like'}</span></button>
      <button type="button" style={actionBtn} onClick={() => onSave?.(postId)} aria-pressed={saved}><span>🔖</span><span>{saved ? 'Saved' : 'Save'}</span></button>
      <button type="button" style={actionBtn} onClick={() => onShare?.(postId)}><span>↗</span><span>Share</span></button>
      <button type="button" style={{ ...actionBtn, border: '1px solid var(--border)', background: 'var(--surface-2)' }} onClick={() => onReport?.(postId)}><span>⚠</span><span>Report</span></button>
    </div>
  );
}

export interface TirbeoFeedProps { posts: TirbeoPost[]; onLike?: (id: string) => void; onComment?: (id: string) => void; onShare?: (id: string) => void; onSave?: (id: string) => void; }
export function TirbeoFeed({ posts, onLike, onComment, onShare, onSave }: TirbeoFeedProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };
  return (
    <div style={style}>
      {posts.map((p) => (
        <TirbeoPostCard key={p.id} post={p} onLike={onLike} onComment={onComment} onShare={onShare} onSave={onSave} />
      ))}
    </div>
  );
}

export interface TirbeoPollProps { id: string; question: string; options: Array<{ id: string; label: string }>; votes?: number; }
export function TirbeoPoll({ id, question, options, votes = 0 }: TirbeoPollProps) {
  const panelStyle: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 16, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 };
  const optionStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 14, cursor: 'pointer', width: '100%' };
  const [selected, setSelected] = React.useState<string | null>(null);
  const vote = (optionId: string) => { if (selected) return; setSelected(optionId); };
  const pct = options.length ? Math.round((votes / options.length) * 100) : 0;
  return (
    <div style={panelStyle}>
      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg)' }}>{question}</div>
      {options.map((o) => (
        <button key={o.id} type="button" style={optionStyle} onClick={() => vote(o.id)}>
          <span>{o.label}</span>
          {selected === o.id ? <Check size={14} style={{ marginLeft: 'auto' }} /> : null}
        </button>
      ))}
      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{votes} votes</div>
    </div>
  );
}

export interface TirbeoShareDialogProps {
  open: boolean;
  onClose?: () => void;
  postId?: string;
  onShare?: (channel: string) => void;
}

export function TirbeoShareDialog({ open, onClose, postId, onShare }: TirbeoShareDialogProps) {
  const channels = [
    { id: 'copy', label: 'Copy link' },
    { id: 'x', label: 'X / Twitter' },
    { id: 'facebook', label: 'Facebook' },
    { id: 'whatsapp', label: 'WhatsApp' },
    { id: 'telegram', label: 'Telegram' },
  ];
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const itemStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 14, fontWeight: 600, cursor: 'pointer', textAlign: 'left' };
  const glyph = (id: string): string => (id === 'copy' ? '🔗' : id === 'x' ? '𝕏' : id === 'facebook' ? 'f' : id === 'whatsapp' ? '💬' : '✈️');
  const label = (id: string): string => (id === 'copy' ? 'Copy link' : id === 'x' ? 'X / Twitter' : id === 'facebook' ? 'Facebook' : id === 'whatsapp' ? 'WhatsApp' : 'Telegram');
  void postId;
  return (
    <TirbeoModal open={open} onClose={onClose} title="Share post" size="sm">
      <div style={style}>
        {channels.map((c) => (
          <button key={c.id} type="button" onClick={() => { onShare?.(c.id); onClose?.(); }} style={itemStyle}>
            <span style={{ width: 28, textAlign: 'center' }}>{glyph(c.id)}</span>
            <span style={{ flex: 1 }}>{c.label}</span>
          </button>
        ))}
      </div>
    </TirbeoModal>
  );
}

export interface TirbeoReportDialogProps {
  open: boolean;
  onClose?: () => void;
  onReport?: (reason: string) => void;
  postId?: string;
}

export function TirbeoReportDialog({ open, onClose, onReport, postId }: TirbeoReportDialogProps) {
  const [reason, setReason] = useState('spam');
  const reasons = ['spam', 'harassment', 'hate', 'violence', 'misinformation', 'other'];
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const itemStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 14, cursor: 'pointer', textAlign: 'left' };
  const errStyle: React.CSSProperties = { fontSize: 13, color: 'var(--danger)' };
  const submitStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: 0, background: 'var(--danger)', color: 'var(--accent-contrast)', fontWeight: 700, cursor: 'pointer' };
  const submitBg = 'var(--danger)';
  void postId;
  return (
    <TirbeoModal open={open} onClose={onClose} title="Report post" size="sm">
      <div style={style}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {reasons.map((r) => (
            <button key={r} type="button" onClick={() => setReason(r)} style={{ ...itemStyle, background: reason === r ? 'var(--accent-soft)' : 'var(--surface)', borderColor: reason === r ? 'var(--accent)' : 'var(--border)' }}>{r}</button>
          ))}
        </div>
        <button type="button" onClick={() => { onReport?.(reason); onClose?.(); }} style={{ ...submitStyle, background: submitBg }}>Submit report</button>
        {errStyle ? <div style={errStyle}>Thanks — our team will review.</div> : null}
      </div>
    </TirbeoModal>
  );
}

export interface TirbeoCommentInputProps {
  postId?: string;
  value: string;
  onChange: (v: string) => void;
  onSubmit?: (content: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function TirbeoCommentInput({ postId, value, onChange, onSubmit, placeholder = 'Write a comment…', disabled = false }: TirbeoCommentInputProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const textareaStyle: React.CSSProperties = { width: '100%', minHeight: 80, resize: 'none', borderRadius: 14, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: 12, fontSize: 14 };
  const actionsStyle: React.CSSProperties = { display: 'flex', justifyContent: 'flex-end', gap: 8 };
  const sendStyle: React.CSSProperties = { height: 40, padding: '0 16px', borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer' };
  const submit = () => { const v = value.trim(); if (!v) return; onSubmit?.(v); };
  return (
    <div className="tirbeo-field w-full" style={style}>
      <textarea className="tb-control" style={textareaStyle} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} />
      <div style={actionsStyle}>
        <button type="button" style={sendStyle} onClick={submit} disabled={disabled || !value.trim()}>Comment</button>
      </div>
    </div>
  );
}

export interface TirbeoCommentThreadProps {
  comments?: TirbeoComment[];
  onReply?: (parentId: string, content: string) => void;
}

export function TirbeoCommentThread({ comments = [], onReply }: TirbeoCommentThreadProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const replyStyle: React.CSSProperties = { alignSelf: 'flex-start', border: 0, background: 'transparent', color: 'var(--accent)', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: 4 };
  const rootStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const containerStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const renderComments = (items: TirbeoComment[], parentId?: string): React.ReactNode =>
    items.map((c) => (
      <div key={c.id} style={containerStyle}>
        <TirbeoComment comment={c} onReply={parentId ? () => onReply?.(parentId, c.content) : undefined} />
        {((c as { children?: TirbeoComment[] }).children)?.length ? renderComments((c as { children?: TirbeoComment[] }).children ?? [], c.id) : null}
      </div>
    ));
  return <div style={rootStyle}>{renderComments(comments)}</div>;
}

export interface TirbeoFollowerListProps { users?: TirbeoUser[]; onFollow?: (id: string) => void; }
export function TirbeoFollowerList({ users = [], onFollow }: TirbeoFollowerListProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const itemStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)' };
  const nameStyle: React.CSSProperties = { fontSize: 14, fontWeight: 600, color: 'var(--fg)' };
  const handleStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const followStyle: React.CSSProperties = { height: 32, padding: '0 12px', borderRadius: 999, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontSize: 12, fontWeight: 700, cursor: 'pointer' };
  return (
    <div style={style}>
      {users.map((u) => (
        <div key={u.id} style={itemStyle}>
          <span style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: 'var(--fg)' }}>{(u.displayName ?? u.username).slice(0, 1).toUpperCase()}</span>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <span style={nameStyle}>{u.displayName ?? u.username}</span>
            <span style={handleStyle}>@{u.username}</span>
          </div>
          <button type="button" style={followStyle} onClick={() => onFollow?.(u.id)}>Follow</button>
        </div>
      ))}
    </div>
  );
}

export interface TirbeoFollowingListProps { users?: TirbeoUser[]; onUnfollow?: (id: string) => void; }
export function TirbeoFollowingList({ users = [], onUnfollow }: TirbeoFollowingListProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const itemStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)' };
  const nameStyle: React.CSSProperties = { fontSize: 14, fontWeight: 600, color: 'var(--fg)' };
  const handleStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const unfollowStyle: React.CSSProperties = { height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--fg)', fontSize: 12, fontWeight: 700, cursor: 'pointer' };
  return (
    <div style={style}>
      {users.map((u) => (
        <div key={u.id} style={itemStyle}>
          <span style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: 'var(--fg)' }}>{(u.displayName ?? u.username).slice(0, 1).toUpperCase()}</span>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <span style={nameStyle}>{u.displayName ?? u.username}</span>
            <span style={handleStyle}>@{u.username}</span>
          </div>
          <button type="button" style={unfollowStyle} onClick={() => onUnfollow?.(u.id)}>Unfollow</button>
        </div>
      ))}
    </div>
  );
}

export interface TirbeoPollCreatorProps { question?: string; options?: Array<{ id: string; label: string }>; onCreate?: (question: string, options: string[]) => void; }
export function TirbeoPollCreator({ question, options, onCreate }: TirbeoPollCreatorProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const inputStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 };
  const optStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 };
  const submitStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, cursor: 'pointer' };
  const [q, setQ] = useState(question ?? '');
  const [opts, setOpts] = useState<string[]>(options?.map((o) => o.label) ?? ['', '']);
  const update = (i: number, v: string) => { const next = [...opts]; next[i] = v; setOpts(next); };
  const create = () => { const clean = opts.map((o) => o.trim()).filter(Boolean); if (!q.trim() || clean.length < 2) return; onCreate?.(q.trim(), clean); };
  return (
    <div className="tirbeo-field w-full" style={style}>
      <input className="tb-control" style={inputStyle} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Poll question" />
      {opts.map((o, i) => (
        <div key={i} style={{ display: 'flex', gap: 8 }}>
          <input className="tb-control" style={optStyle} value={o} onChange={(e) => update(i, e.target.value)} placeholder={`Option ${i + 1}`} />
          {i >= 2 ? <button type="button" onClick={() => setOpts(opts.filter((_, idx) => idx !== i))} style={{ height: 44, padding: '0 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', cursor: 'pointer' }}>✕</button> : null}
        </div>
      ))}
      {opts.length < 4 ? <button type="button" onClick={() => setOpts([...opts, ''])} style={{ alignSelf: 'flex-start', height: 36, padding: '0 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', cursor: 'pointer' }}>Add option</button> : null}
      <div><button type="button" style={submitStyle} onClick={create}>Create poll</button></div>
    </div>
  );
}

export interface TirbeoReactionPickerProps { postId?: string; onReact?: (postId: string, emoji: string) => void; }
export function TirbeoReactionPicker({ postId, onReact }: TirbeoReactionPickerProps) {
  const emojis = ['❤️', '😂', '😍', '😭', '🔥', '😮', '😢', '👏', '🙏', '💯', '🚀', '✨'];
  const style: React.CSSProperties = { display: 'flex', gap: 6, flexWrap: 'wrap' };
  const btnStyle: React.CSSProperties = { width: 40, height: 40, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', fontSize: 20, cursor: 'pointer' };
  const labelStyle: React.CSSProperties = { fontSize: 13, color: 'var(--muted)' };
  return (
    <div className="tirbeo-field w-full">
      <div style={style}>{emojis.map((e) => <button key={e} type="button" style={btnStyle} onClick={() => onReact?.(postId ?? '', e)} aria-label={`React ${e}`}>{e}</button>)}</div>
      <p className="tb-hint">Reactions</p>
    </div>
  );
}

export interface TirbeoUserBadgeProps { verified?: boolean; provider?: string; size?: number; }
export function TirbeoUserBadge({ verified = false, provider, size = 16 }: TirbeoUserBadgeProps) {
  const style: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4 };
  const badgeStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: verified ? 'var(--accent)' : 'var(--surface-2)', color: verified ? 'var(--accent-contrast)' : 'var(--muted)', width: size, height: size };
  const CheckIcon = verified ? Check : X;
  return (
    <span style={style} title={verified ? `Verified via ${provider ?? 'official'}` : 'Unverified'}>
      <CheckIcon size={size} />
    </span>
  );
}

export interface TirbeoOnlineStatusProps { online?: boolean; lastActive?: string; }
export function TirbeoOnlineStatus({ online, lastActive }: TirbeoOnlineStatusProps) {
  const style: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6 };
  const dotStyle: React.CSSProperties = { width: 8, height: 8, borderRadius: '50%', background: online ? 'var(--success)' : 'var(--muted)' };
  const textStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  return (
    <span style={style}>
      <span style={dotStyle} />
      <span style={textStyle}>{online ? 'Online' : lastActive ?? 'Offline'}</span>
    </span>
  );
}

export interface TirbeoStory {
  id: string;
  userId: string;
  mediaUrl?: string;
  caption?: string;
  createdAt: string;
}

export interface TirbeoStoryRingProps {
  stories?: TirbeoStory[];
  activeIndex?: number;
  onOpen?: (id: string) => void;
}

export function TirbeoStoryRing({ stories = [], activeIndex = 0, onOpen }: TirbeoStoryRingProps) {
  const style: React.CSSProperties = { display: 'flex', gap: 8 };
  const ringStyle: React.CSSProperties = { width: 56, height: 56, borderRadius: '50%', padding: 2, border: '2px solid var(--accent)', background: 'var(--surface)', cursor: 'pointer' };
  const innerStyle: React.CSSProperties = { width: '100%', height: '100%', borderRadius: '50%', background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 700, color: 'var(--fg)' };
  const labelStyle: React.CSSProperties = { fontSize: 11, color: 'var(--muted)', textAlign: 'center', marginTop: 4 };
  const idxStyle: React.CSSProperties = { fontSize: 10, color: 'var(--muted)' };
  return (
    <div style={style}>
      {stories.map((s, i) => (
        <div key={s.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <div style={ringStyle} onClick={() => onOpen?.(s.id)}>
            <div style={innerStyle}>{(s.userId ?? 'U').slice(0, 1).toUpperCase()}</div>
          </div>
          <span style={labelStyle}>{s.caption ?? 'Story'}</span>
          <span style={idxStyle}>{i === activeIndex ? '•' : ''}</span>
        </div>
      ))}
    </div>
  );
}

export interface TirbeoStoryProps {
  story: TirbeoStory;
}

export function TirbeoStory({ story }: TirbeoStoryProps) {
  const style: React.CSSProperties = { width: 320, height: 480, borderRadius: 24, background: 'var(--surface-2)', border: '1px solid var(--border)', overflow: 'hidden', position: 'relative' };
  const mediaStyle: React.CSSProperties = { position: 'absolute', inset: 0, background: 'var(--surface)' };
  const captionStyle: React.CSSProperties = { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, background: 'linear-gradient(transparent, rgba(0,0,0,0.75))', color: 'var(--fg)', fontSize: 14 };
  return (
    <TirbeoModal open onClose={() => {}} title={story.caption ?? 'Story'} size="sm">
      <div style={style}>
        <div style={mediaStyle} />
        <div style={captionStyle}>{story.caption}</div>
      </div>
    </TirbeoModal>
  );
}

export interface TirbeoStoryComposerProps {
  userId: string;
  onPublish?: (caption?: string) => void;
}

export function TirbeoStoryComposer({ userId, onPublish }: TirbeoStoryComposerProps) {
  const [caption, setCaption] = useState('');
  const inputStyle: React.CSSProperties = { width: '100%', height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 };
  const actionsStyle: React.CSSProperties = { display: 'flex', justifyContent: 'flex-end', gap: 8 };
  const sendStyle: React.CSSProperties = { height: 40, padding: '0 16px', borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 600, cursor: 'pointer' };
  const publish = () => { const c = caption.trim(); if (!c) return; onPublish?.(c); };
  return (
    <div className="tirbeo-field w-full" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <input className="tb-control" style={inputStyle} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Story caption" />
      <div style={actionsStyle}>
        <button type="button" style={sendStyle} onClick={publish}>Publish</button>
      </div>
    </div>
  );
}

export interface TirbeoPollViewProps {
  poll: { id: string; question: string; options: Array<{ id: string; label: string; votes?: number }> };
  onVote?: (optionId: string) => void;
}

export function TirbeoPollView({ poll, onVote }: TirbeoPollViewProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const qStyle: React.CSSProperties = { fontSize: 16, fontWeight: 700, color: 'var(--fg)' };
  const optStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', cursor: 'pointer', fontSize: 14 };
  const pctStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const total = poll.options.reduce((a, o) => a + (o.votes ?? 0), 0) || 1;
  return (
    <div className="tirbeo-field w-full" style={style}>
      <div style={qStyle}>{poll.question}</div>
      {poll.options.map((o) => (
        <div key={o.id} style={optStyle} onClick={() => onVote?.(o.id)}>
          <span style={{ flex: 1 }}>{o.label}</span>
          <span style={pctStyle}>{Math.round(((o.votes ?? 0) / total) * 100)}%</span>
        </div>
      ))}
    </div>
  );
}

export interface TirbeoPollResultsProps {
  poll: { id: string; question: string; options: Array<{ id: string; label: string; votes?: number }> };
}

export function TirbeoPollResults({ poll }: TirbeoPollResultsProps) {
  return <TirbeoPollView poll={poll} />;
}

export function TirbeoHashtag({ tag }: { tag: string }) {
  const style: React.CSSProperties = { color: 'var(--accent)', fontWeight: 700 };
  return <span style={style}>#{tag}</span>;
}

export function TirbeoMention({ username }: { username: string }) {
  const style: React.CSSProperties = { color: 'var(--accent)', fontWeight: 700 };
  return <span style={style}>@{username}</span>;
}
