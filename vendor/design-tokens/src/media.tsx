'use client';

import React from 'react';
import type { ReactNode } from 'react';
import { Check, CircleAlert, Info, X } from './react';
import { TirbeoButton } from './buttons';
import { TirbeoModal } from './overlays';

export interface TirbeoImageProps { src?: string; alt?: string; ratio?: string; }
export function TirbeoImage({ src, alt, ratio }: TirbeoImageProps) {
  const style: React.CSSProperties = { width: '100%', height: ratio ? ratio : 'auto', objectFit: 'cover', borderRadius: 16, background: 'var(--surface-2)', border: '1px solid var(--border)' };
  return <img src={src} alt={alt ?? 'image'} style={style} />;
}

export interface TirbeoImageUploadProps {
  accept?: string;
  maxSize?: number;
  multiple?: boolean;
  onChange?: (files: Array<File>) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
}

export function TirbeoImageUpload({ accept, maxSize, multiple = false, onChange, onError, disabled = false }: TirbeoImageUploadProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = React.useState(false);
  const acceptValue = accept ?? 'image/*';
  const maxBytes = maxSize ?? 10 * 1024 * 1024;
  const handle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    if (files.some((f) => f.size > maxBytes)) { onError?.('File too large'); return; }
    setBusy(true);
    onChange?.(files.slice(0, multiple ? undefined : 1));
    setBusy(false);
  };
  const pickStyle: React.CSSProperties = { height: 140, borderRadius: 16, border: '1px dashed var(--border-strong)', background: 'var(--surface)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--muted)', fontSize: 13, cursor: disabled ? 'not-allowed' : 'pointer' };
  const busyStyle: React.CSSProperties = { position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12, fontWeight: 600 };
  const panelStyle: React.CSSProperties = { position: 'relative', ...pickStyle };
  return (
    <div style={panelStyle}>
      <input ref={inputRef} type="file" accept={acceptValue} multiple={multiple} hidden onChange={handle} disabled={disabled} />
      <span>Upload image</span>
      <span style={{ fontSize: 12 }}>{maxSize ? `${Math.round(maxSize / 1024 / 1024)}MB max` : 'Any size'}</span>
      {busy ? <span style={busyStyle}>Uploading…</span> : null}
    </div>
  );
}

export interface TirbeoImageCropperProps { src?: string; aspectRatio?: number; onCrop?: (crop: { width: number; height: number }) => void; onClose?: () => void; }
export function TirbeoImageCropper({ src, aspectRatio, onCrop, onClose }: TirbeoImageCropperProps) {
  const style: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };
  const frameStyle: React.CSSProperties = { position: 'relative', width: '100%', aspectRatio: aspectRatio ? `${aspectRatio} / 1` : '4 / 3', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, overflow: 'hidden' };
  const frameInner: React.CSSProperties = { position: 'absolute', inset: 0, background: src ? 'linear-gradient(90deg, transparent, transparent)' : 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 13 };
  const actionsStyle: React.CSSProperties = { display: 'flex', justifyContent: 'flex-end', gap: 8 };
  const cancelStyle: React.CSSProperties = { height: 42, padding: '0 16px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontWeight: 600, cursor: 'pointer' };
  const applyStyle: React.CSSProperties = { height: 42, padding: '0 16px', borderRadius: 12, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 600, cursor: 'pointer' };
  return (
    <div style={style}>
      <div style={frameStyle}><div style={frameInner}><span>Image preview</span></div></div>
      <div style={actionsStyle}>
        <button type="button" style={cancelStyle} onClick={onClose}>Cancel</button>
        <button type="button" style={applyStyle} onClick={() => onCrop?.({ width: 1080, height: 810 })}>Apply crop</button>
      </div>
    </div>
  );
}

export interface TirbeoImageGalleryProps { images?: Array<{ id: string; src?: string; alt?: string }>; onSelect?: (id: string) => void; }
export function TirbeoImageGallery({ images = [], onSelect }: TirbeoImageGalleryProps) {
  const style: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 };
  const cellStyle: React.CSSProperties = { aspectRatio: '1', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)', background: 'var(--surface)', cursor: 'pointer' };
  const imgStyle: React.CSSProperties = { width: '100%', height: '100%', objectFit: 'cover', display: 'block' };
  const captionStyle: React.CSSProperties = { fontSize: 11, color: 'var(--muted)', padding: '6px 8px' };
  return (
    <div style={style}>
      {images.map((im) => (
        <div key={im.id} style={cellStyle} onClick={() => onSelect?.(im.id)}>
          <img src={im.src} alt={im.alt} style={imgStyle} />
          <div style={captionStyle}>{im.alt ?? im.id}</div>
        </div>
      ))}
    </div>
  );
}

export interface TirbeoImageLightboxProps { open: boolean; src?: string; onClose?: () => void; }
export function TirbeoImageLightbox({ open, src, onClose }: TirbeoImageLightboxProps) {
  const panelStyle: React.CSSProperties = { position: 'fixed', inset: 0, zIndex: 110, background: 'rgba(10,12,18,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 };
  const imgStyle: React.CSSProperties = { maxWidth: '100%', maxHeight: '80dvh', borderRadius: 16, border: '1px solid var(--border)' };
  const closeStyle: React.CSSProperties = { position: 'absolute', top: 20, right: 20, border: 0, background: 'var(--surface-2)', color: 'var(--fg)', borderRadius: 999, width: 40, height: 40, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' };
  if (!open) return null;
  return (
    <div style={panelStyle}>
      <img src={src} alt="preview" style={imgStyle} />
      <button type="button" style={closeStyle} onClick={onClose} aria-label="Close">✕</button>
    </div>
  );
}

export interface TirbeoVideoProps { src?: string; poster?: string; controls?: boolean; onEnded?: () => void; }
export function TirbeoVideo({ src, poster, controls = true, onEnded }: TirbeoVideoProps) {
  const style: React.CSSProperties = { width: '100%', borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--border)' };
  return <video src={src} poster={poster} controls={controls} onEnded={onEnded} style={style} />;
}

export interface TirbeoVideoPlayerProps { src?: string; title?: string; onEnded?: () => void; }
export function TirbeoVideoPlayer({ src, title, onEnded }: TirbeoVideoPlayerProps) {
  const style: React.CSSProperties = { borderRadius: 16, overflow: 'hidden', border: '1px solid var(--border)', background: 'var(--surface)' };
  const titleBar: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' };
  const titleStyle: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: 'var(--fg)', flex: 1 };
  return (
    <div style={style}>
      <video src={src} controls onEnded={onEnded} style={{ width: '100%', display: 'block' }} />
      <div style={titleBar}><span style={titleStyle}>{title}</span><span style={{ fontSize: 12, color: 'var(--muted)' }}>HD</span></div>
    </div>
  );
}

export interface TirbeoAudioPlayerProps { src?: string; title?: string; artist?: string; duration?: number; }
export function TirbeoAudioPlayer({ src, title, artist, duration = 0 }: TirbeoAudioPlayerProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, background: 'var(--surface-2)', border: '1px solid var(--border)' };
  const barStyle: React.CSSProperties = { flex: 1, height: 6, borderRadius: 3, background: 'var(--track)', overflow: 'hidden' };
  const fillStyle: React.CSSProperties = { width: `${Math.min(100, (duration / 180) * 100)}%`, height: '100%', background: 'var(--accent)' };
  const titleStyle: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: 'var(--fg)' };
  const artistStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const timeStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const dur = isFinite(duration) && duration > 0 ? fmt(duration) : '0:00';
  return (
    <div style={panelStyle}>
      <span style={{ fontSize: 20 }}>🎵</span>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={barStyle}><div style={fillStyle} /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={titleStyle}>{title}</span><span style={timeStyle}>{dur}</span></div>
      </div>
      <span style={artistStyle}>{artist}</span>
    </div>
  );
}

export interface TirbeoGifPickerProps { onSelect?: (gif: string) => void; onClose?: () => void; }
export function TirbeoGifPicker({ onSelect, onClose }: TirbeoGifPickerProps) {
  const gifs = ['🔥', '😂', '😍', '😭', '🥳', '😎', '🤔', '😅', '🙌', '👏', '💪', '🚀', '✨', '🎉', '❤️', '💯', '⭐', '☀️', '🌙', '☕'];
  const style: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))', gap: 6 };
  const cellStyle: React.CSSProperties = { aspectRatio: '1', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', fontSize: 28, cursor: 'pointer' };
  return (
    <div style={style}>
      {gifs.map((g) => <button key={g} type="button" style={cellStyle} onClick={() => onSelect?.(g)}>{g}</button>)}
    </div>
  );
}

export interface TirbeoRichTextEditorProps { value: string; onChange: (v: string) => void; placeholder?: string; }
export function TirbeoRichTextEditor({ value, onChange, placeholder }: TirbeoRichTextEditorProps) {
  const style: React.CSSProperties = { width: '100%', minHeight: 140, borderRadius: 14, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: 12, fontSize: 14, fontFamily: 'inherit' };
  return <textarea className="tb-control" style={style} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />;
}

export interface TirbeoMarkdownProps { source: string; }
export function TirbeoMarkdown({ source }: TirbeoMarkdownProps) {
  const style: React.CSSProperties = { fontSize: 14, color: 'var(--fg)', lineHeight: 1.6, whiteSpace: 'pre-wrap' };
  const headingStyle: React.CSSProperties = { fontSize: 18, fontWeight: 700, color: 'var(--fg)', margin: '8px 0' };
  const listStyle: React.CSSProperties = { margin: '4px 0', paddingLeft: 18 };
  const paragraphStyle: React.CSSProperties = { margin: '6px 0' };
  const blocks: React.ReactNode[] = [];
  source.split('\n').forEach((line, i) => {
    if (line.startsWith('# ')) blocks.push(<div key={i} style={headingStyle}>{line.slice(2)}</div>);
    else if (line.startsWith('- ')) blocks.push(<div key={i} style={listStyle}>• {line.slice(2)}</div>);
    else blocks.push(<div key={i} style={paragraphStyle}>{line || ' '}</div>);
  });
  return <div style={style}>{blocks}</div>;
}

export interface TirbeoCodeBlockProps { code: string; language?: string; }
export function TirbeoCodeBlock({ code, language = 'code' }: TirbeoCodeBlockProps) {
  const style: React.CSSProperties = { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 14, padding: 14, overflowX: 'auto' };
  const metaStyle: React.CSSProperties = { fontSize: 11, color: 'var(--muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.6 };
  return (
    <div style={style}>
      <div style={metaStyle}>{language}</div>
      <pre style={{ margin: 0, fontSize: 12, color: 'var(--fg)', fontFamily: 'ui-monospace, monospace', whiteSpace: 'pre', overflowX: 'auto' }}>{code}</pre>
    </div>
  );
}

export interface TirbeoLinkPreviewProps { url?: string; title?: string; description?: string; image?: string; }
export function TirbeoLinkPreview({ url, title, description, image }: TirbeoLinkPreviewProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', gap: 12, padding: 12, borderRadius: 16, background: 'var(--surface-2)', border: '1px solid var(--border)' };
  const thumbStyle: React.CSSProperties = { width: 56, height: 56, borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)', overflow: 'hidden', flex: 'none' };
  const thumbImg: React.CSSProperties = { width: '100%', height: '100%', objectFit: 'cover' };
  const titleStyle: React.CSSProperties = { fontSize: 14, fontWeight: 700, color: 'var(--fg)' };
  const descStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const urlStyle: React.CSSProperties = { fontSize: 11, color: 'var(--accent)' };
  return (
    <div style={panelStyle}>
      <div style={thumbStyle}>{image ? <img src={image} alt="" style={thumbImg} /> : <Info size={18} style={{ color: 'var(--muted)', margin: 'auto' }} />}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={titleStyle}>{title ?? 'Link'}</span>
        <span style={descStyle}>{description ?? 'No description'}</span>
        <span style={urlStyle}>{url}</span>
      </div>
    </div>
  );
}
