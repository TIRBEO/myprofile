'use client';

import React from 'react';
import type { ReactNode } from 'react';
import { Check, CircleAlert } from './react';
import { TirbeoButton } from './buttons';

export interface TirbeoMessage {
  id: string;
  conversationId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt?: string;
  own?: boolean;
  status?: 'sending' | 'sent' | 'delivered' | 'read';
}

export interface TirbeoConversation {
  id: string;
  participantName: string;
  participantId: string;
  lastMessage?: string;
  lastAt?: string;
  unread?: number;
}

export interface TirbeoAttachment {
  id: string;
  fileName: string;
  fileUrl: string;
  size?: number;
  mimeType?: string;
}

export function TirbeoChat({ conversationId, messages, onSend, onBack, title }: { conversationId?: string; messages?: TirbeoMessage[]; onSend?: (content: string) => void; onBack?: () => void; title?: string }) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 420 };
  const headerStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--border)' };
  const bodyStyle: React.CSSProperties = { flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 8 };
  const bubbleStyle = (own?: boolean): React.CSSProperties => ({ maxWidth: '78%', padding: '10px 14px', borderRadius: own ? '18px 18px 4px 18px' : '18px 18px 18px 4px', background: own ? 'var(--accent)' : 'var(--surface-2)', color: own ? 'var(--accent-contrast)' : 'var(--fg)', fontSize: 14, lineHeight: 1.45 });
  const bubbleMetaStyle: React.CSSProperties = { display: 'block', fontSize: 11, opacity: 0.7, marginTop: 4 };
  const inputBarStyle: React.CSSProperties = { display: 'flex', gap: 8, padding: '12px 16px', borderTop: '1px solid var(--border)' };
  const inputStyle: React.CSSProperties = { flex: 1, height: 44, borderRadius: 22, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 16px', fontSize: 14 };
  const sendStyle: React.CSSProperties = { height: 44, padding: '0 16px', borderRadius: 22, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, cursor: 'pointer' };
  const backStyle: React.CSSProperties = { border: 0, background: 'transparent', padding: 6, cursor: 'pointer', color: 'var(--muted)', display: 'inline-flex' };
  return (
    <div style={style}>
      <div style={headerStyle}>
        {onBack ? <button type="button" style={backStyle} onClick={onBack} aria-label="Back">←</button> : null}
        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--fg)', flex: 1 }}>{title ?? 'Chat'}</div>
      </div>
      <div style={bodyStyle}>
        {(messages ?? []).map((m) => (
          <div key={m.id} style={{ display: 'flex', justifyContent: m.own ? 'flex-end' : 'flex-start' }}>
            <div style={{ ...bubbleStyle(m.own), maxWidth: '80%' }}>
              <div>{m.content}</div>
              <span style={bubbleMetaStyle}>{m.createdAt}</span>
            </div>
          </div>
        ))}
      </div>
      <div style={inputBarStyle}>
        <input className="tb-control" style={inputStyle} placeholder="Message" onChange={(e) => {}} />
        <button type="button" style={sendStyle} onClick={() => { /* noop */ }}>Send</button>
      </div>
    </div>
  );
}

export interface TirbeoChatListProps { conversations: TirbeoConversation[]; activeId?: string; onSelect?: (id: string) => void; onNew?: () => void; }
export function TirbeoChatList({ conversations, activeId, onSelect, onNew }: TirbeoChatListProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  const itemStyle = (c: TirbeoConversation): React.CSSProperties => ({ display: 'flex', gap: 10, alignItems: 'center', padding: 12, borderRadius: 14, border: '1px solid var(--border)', background: c.id === activeId ? 'var(--accent-soft)' : 'var(--surface-2)', cursor: 'pointer' });
  const avatarStyle: React.CSSProperties = { width: 40, height: 40, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--fg)', fontSize: 14 };
  const nameStyle: React.CSSProperties = { fontSize: 14, fontWeight: 700, color: 'var(--fg)' };
  const lastStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const unreadStyle: React.CSSProperties = { fontSize: 11, color: 'var(--accent)', fontWeight: 700 };
  const newBtn: React.CSSProperties = { height: 44, borderRadius: 14, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, cursor: 'pointer' };
  return (
    <div style={panelStyle}>
      <button type="button" style={newBtn} onClick={onNew}>New chat</button>
      {conversations.map((c) => (
        <div key={c.id} style={itemStyle(c)} onClick={() => onSelect?.(c.id)}>
          <span style={avatarStyle}>{c.participantName.slice(0, 1).toUpperCase()}</span>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={nameStyle}>{c.participantName}</span>
            <span style={lastStyle}>{c.lastMessage}</span>
          </div>
          {c.unread ? <span style={unreadStyle}>{c.unread}</span> : null}
        </div>
      ))}
    </div>
  );
}

export interface TirbeoChatHeaderProps { title?: string; onMenu?: () => void; onBack?: () => void; }
export function TirbeoChatHeader({ title, onMenu, onBack }: TirbeoChatHeaderProps) {
  const style: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--border)' };
  const titleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 700, color: 'var(--fg)', flex: 1 };
  const backStyle: React.CSSProperties = { border: 0, background: 'transparent', padding: 6, cursor: 'pointer', color: 'var(--muted)', display: 'inline-flex' };
  const menuBtn: React.CSSProperties = { border: 0, background: 'transparent', padding: 6, cursor: 'pointer', color: 'var(--muted)', display: 'inline-flex' };
  return (
    <div style={style}>
      {onBack ? <button type="button" style={backStyle} onClick={onBack} aria-label="Back">←</button> : null}
      <span style={titleStyle}>{title}</span>
      <button type="button" style={menuBtn} onClick={onMenu} aria-label="Menu">⋯</button>
    </div>
  );
}

export interface TirbeoChatInputProps { value: string; onChange: (v: string) => void; onSend?: () => void; placeholder?: string; disabled?: boolean; }
export function TirbeoChatInput({ value, onChange, onSend, placeholder = 'Message', disabled = false }: TirbeoChatInputProps) {
  const inputStyle: React.CSSProperties = { flex: 1, height: 44, borderRadius: 22, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 16px', fontSize: 14 };
  const sendStyle: React.CSSProperties = { height: 44, padding: '0 16px', borderRadius: 22, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer' };
  return (
    <div style={{ display: 'flex', gap: 8, padding: '12px 16px', borderTop: '1px solid var(--border)' }}>
      <input className="tb-control" style={inputStyle} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} />
      <button type="button" style={sendStyle} onClick={onSend} disabled={disabled}>Send</button>
    </div>
  );
}

export interface TirbeoMessageProps { message: TirbeoMessage; onReply?: () => void; onEdit?: () => void; onDelete?: () => void; onReact?: () => void; }
export function TirbeoMessage({ message, onReply, onEdit, onDelete, onReact }: TirbeoMessageProps) {
  const panelStyle = (own?: boolean): React.CSSProperties => ({ maxWidth: '78%', padding: '10px 14px', borderRadius: own ? '18px 18px 4px 18px' : '18px 18px 18px 4px', background: own ? 'var(--accent)' : 'var(--surface-2)', color: own ? 'var(--accent-contrast)' : 'var(--fg)', fontSize: 14, lineHeight: 1.45 });
  const authorStyle: React.CSSProperties = { display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 };
  const authorNameStyle: React.CSSProperties = { fontSize: 12, fontWeight: 700, color: 'var(--fg)' };
  const contentStyle: React.CSSProperties = { fontSize: 14, color: 'var(--fg)' };
  const actionsStyle: React.CSSProperties = { display: 'flex', gap: 4, marginTop: 6 };
  const actionBtn: React.CSSProperties = { border: 0, background: 'transparent', padding: 6, cursor: 'pointer', color: 'var(--muted)', display: 'inline-flex', borderRadius: 8 };
  return (
    <div style={{ display: 'flex', justifyContent: message.own ? 'flex-end' : 'flex-start' }}>
      <div style={panelStyle(message.own)}>
        <div style={authorStyle}><span style={authorNameStyle}>{message.authorName}</span></div>
        <div style={contentStyle}>{message.content}</div>
        <div style={actionsStyle}>
          <button type="button" style={actionBtn} onClick={onReply} aria-label="Reply">↩</button>
          <button type="button" style={actionBtn} onClick={onEdit} aria-label="Edit">✏</button>
          <button type="button" style={actionBtn} onClick={onDelete} aria-label="Delete">🗑</button>
          <button type="button" style={actionBtn} onClick={onReact} aria-label="React">😀</button>
        </div>
      </div>
    </div>
  );
}

export interface TirbeoMessageGroupProps { messages: TirbeoMessage[]; }
export function TirbeoMessageGroup({ messages }: TirbeoMessageGroupProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
  return <div style={style}>{messages.map((m) => <TirbeoMessage key={m.id} message={m} />)}</div>;
}

export interface TirbeoMessageActionsProps { messageId: string; onReply: () => void; onEdit: () => void; onDelete: () => void; onReact: () => void; }
export function TirbeoMessageActions({ messageId, onReply, onEdit, onDelete, onReact }: TirbeoMessageActionsProps) {
  const style: React.CSSProperties = { display: 'flex', gap: 4 };
  const actionBtn: React.CSSProperties = { border: 0, background: 'transparent', padding: 8, cursor: 'pointer', color: 'var(--muted)', display: 'inline-flex', borderRadius: 10 };
  return (
    <div style={style}>
      <button type="button" style={actionBtn} onClick={onReply} aria-label="Reply">↩</button>
      <button type="button" style={actionBtn} onClick={onEdit} aria-label="Edit">✏</button>
      <button type="button" style={actionBtn} onClick={onDelete} aria-label="Delete">🗑</button>
      <button type="button" style={actionBtn} onClick={onReact} aria-label="React">😀</button>
    </div>
  );
}

export interface TirbeoMessageReactionsProps { messageId: string; reactions?: Array<{ emoji: string; userIds: string[] }>; onReact: (messageId: string, emoji: string) => void; }
export function TirbeoMessageReactions({ messageId, reactions = [], onReact }: TirbeoMessageReactionsProps) {
  const style: React.CSSProperties = { display: 'flex', gap: 6, flexWrap: 'wrap' };
  const emojiBtn: React.CSSProperties = { border: '1px solid var(--border)', background: 'var(--surface)', borderRadius: 999, padding: '6px 10px', cursor: 'pointer', fontSize: 14 };
  return (
    <div style={style}>
      {reactions.map((r) => <button key={r.emoji} type="button" style={emojiBtn} onClick={() => onReact(messageId, r.emoji)}>{r.emoji} {r.userIds.length > 0 ? `(${r.userIds.length})` : ''}</button>)}
      <button type="button" style={emojiBtn} onClick={() => onReact(messageId, '👍')}>👍</button>
    </div>
  );
}

export interface TirbeoAttachmentProps { attachment: TirbeoAttachment; onRemove?: (id: string) => void; }
export function TirbeoAttachment({ attachment, onRemove }: TirbeoAttachmentProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)' };
  const metaStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', flex: 1 };
  const nameStyle: React.CSSProperties = { fontSize: 13, fontWeight: 600, color: 'var(--fg)' };
  const sizeStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const removeStyle: React.CSSProperties = { border: 0, background: 'transparent', padding: 6, cursor: 'pointer', color: 'var(--muted)' };
  return (
    <div style={panelStyle}>
      <span style={{ fontSize: 20 }}>📎</span>
      <div style={metaStyle}><span style={nameStyle}>{attachment.fileName}</span><span style={sizeStyle}>{attachment.size ? `${Math.round(attachment.size / 1024)} KB` : 'File'}</span></div>
      {onRemove ? <button type="button" style={removeStyle} onClick={() => onRemove(attachment.id)} aria-label="Remove">✕</button> : null}
    </div>
  );
}

export interface TirbeoVoiceMessageProps { duration?: number; senderName?: string; }
export function TirbeoVoiceMessage({ duration = 0, senderName }: TirbeoVoiceMessageProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)' };
  const barStyle: React.CSSProperties = { flex: 1, height: 4, borderRadius: 2, background: 'var(--track)', overflow: 'hidden' };
  const fillStyle: React.CSSProperties = { width: `${Math.min(100, (duration / 30) * 100)}%`, height: '100%', background: 'var(--accent)' };
  const timeStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  return (
    <div style={panelStyle}>
      <span style={{ fontSize: 18 }}>🎤</span>
      <div style={barStyle}><div style={fillStyle} /></div>
      <span style={timeStyle}>{duration}s</span>
      {senderName ? <span style={{ fontSize: 12, color: 'var(--muted)' }}>{senderName}</span> : null}
    </div>
  );
}

export interface TirbeoTypingIndicatorProps { users?: string[]; names?: string[] }
export function TirbeoTypingIndicator({ users, names }: TirbeoTypingIndicatorProps) {
  const label = names ?? users;
  const style: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', fontSize: 13, color: 'var(--muted)' };
  const dotStyle: React.CSSProperties = { width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', display: 'inline-block' };
  const dotWrap: React.CSSProperties = { display: 'inline-flex', gap: 3 };
  return (
    <div style={style}>
      <span style={dotWrap}><span style={dotStyle} /><span style={dotStyle} /><span style={dotStyle} /></span>
      <span>{label?.length ? label.join(', ') : 'Someone is typing'}</span>
    </div>
  );
}

export interface TirbeoConversationMenuProps { conversationId?: string; onClose?: () => void; onArchive?: (id: string) => void; onDelete?: (id: string) => void; onClear?: (id: string) => void; }
export function TirbeoConversationMenu({ conversationId, onClose, onArchive, onDelete, onClear }: TirbeoConversationMenuProps) {
  const style: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 16, padding: 6, minWidth: 220 };
  const itemStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 12px', borderRadius: 12, border: 0, background: 'transparent', color: 'var(--fg)', cursor: 'pointer', textAlign: 'left', fontSize: 14 };
  const archiveBtn: React.CSSProperties = { ...itemStyle, color: 'var(--fg)' };
  const deleteBtn: React.CSSProperties = { ...itemStyle, color: 'var(--danger)' };
  const clearBtn: React.CSSProperties = { ...itemStyle, color: 'var(--fg)' };
  return (
    <div style={style}>
      <button type="button" style={archiveBtn} onClick={() => onArchive?.(conversationId ?? '')}>Archive</button>
      <button type="button" style={clearBtn} onClick={() => onClear?.(conversationId ?? '')}>Clear history</button>
      <button type="button" style={deleteBtn} onClick={() => onDelete?.(conversationId ?? '')}>Delete</button>
    </div>
  );
}

export interface TirbeoReadReceiptProps { status?: 'sent' | 'delivered' | 'read'; readByMe?: boolean; }
export function TirbeoReadReceipt({ status, readByMe = false }: TirbeoReadReceiptProps) {
  const label = status === 'read' ? (readByMe ? 'Read' : 'Read') : status === 'delivered' ? 'Delivered' : 'Sent';
  const style: React.CSSProperties = { fontSize: 11, color: status === 'read' ? 'var(--accent)' : 'var(--muted)' };
  const CheckIcon = status === 'read' ? Check : CircleAlert;
  return <span style={style}><CheckIcon size={12} /></span>;
}

export interface TirbeoChatSearchProps { value: string; onChange: (v: string) => void; results?: Array<{ id: string; label: string }>; }
export function TirbeoChatSearch({ value, onChange, results = [] }: TirbeoChatSearchProps) {
  const style: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', borderBottom: '1px solid var(--border)' };
  const inputStyle: React.CSSProperties = { flex: 1, height: 38, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14 };
  return (
    <div style={style}>
      <input className="tb-control" style={inputStyle} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Search messages" />
      <span style={{ fontSize: 12, color: 'var(--muted)' }}>{results.length} results</span>
    </div>
  );
}
