'use client';

import React from 'react';
import type { ReactNode } from 'react';
import { Check, CircleAlert, Info, X } from './react';
import { TirbeoButton } from './buttons';
import { TirbeoCheckbox } from './controls';
import { TirbeoModal } from './overlays';
import { TirbeoOTPInput } from './inputs';
import { TirbeoPassword } from './inputs';
import { TirbeoSocialButton } from './buttons';
import { TirbeoTextarea } from './inputs';
import { TirbeoInput } from './inputs';
import { TirbeoSwitch } from './controls';
import { TirbeoDropdown } from './selection';

export interface TirbeoAuthLayoutProps {
  children?: ReactNode;
  title?: string;
  subtitle?: string;
  social?: ReactNode;
}

export function TirbeoAuthLayout({ children, title, subtitle, social }: TirbeoAuthLayoutProps) {
  const panelStyle: React.CSSProperties = { width: '100%', maxWidth: 440, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 24, padding: 24, boxShadow: '0 40px 90px -18px rgba(0,0,0,0.55)' };
  const titleStyle: React.CSSProperties = { fontSize: 22, fontWeight: 700, color: 'var(--fg)', textAlign: 'center' };
  const subStyle: React.CSSProperties = { fontSize: 14, color: 'var(--muted)', textAlign: 'center', marginTop: 6 };
  const socialStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 };
  const dividerStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, margin: '16px 0', color: 'var(--muted)', fontSize: 12 };
  const lineStyle: React.CSSProperties = { flex: 1, height: 1, background: 'var(--border)' };
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '24px 16px', background: 'var(--bg)' }}>
      <div style={{ width: '100%', maxWidth: 880, display: 'grid', gridTemplateColumns: '1fr', gap: 24, alignItems: 'start' }}>
        <div style={{ ...panelStyle, maxWidth: 440 }}>{children}</div>
      </div>
      {social ? <div style={{ ...panelStyle, maxWidth: 440, marginTop: 16 }}>{social}</div> : null}
      {social ? <div style={dividerStyle}><span style={lineStyle} /><span>or</span><span style={lineStyle} /></div> : null}
      {title ? <div style={titleStyle}>{title}</div> : null}
      {subtitle ? <div style={subStyle}>{subtitle}</div> : null}
    </div>
  );
}

export interface TirbeoLoginFormProps {
  email: string;
  password: string;
  onEmailChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onSubmit: () => void;
  loading?: boolean;
  error?: string;
  submitLabel?: string;
}

export function TirbeoLoginForm({ email, password, onEmailChange, onPasswordChange, onSubmit, loading = false, error, submitLabel = 'Log in' }: TirbeoLoginFormProps) {
  const errorStyle: React.CSSProperties = { fontSize: 13, color: 'var(--danger)', background: 'color-mix(in srgb, var(--danger) 8%, transparent)', border: '1px solid var(--danger)', borderRadius: 12, padding: '10px 12px' };
  const submitStyle: React.CSSProperties = { height: 48, borderRadius: 14, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, fontSize: 15, cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.6 : 1 };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {error ? <div style={errorStyle} role="alert">{error}</div> : null}
      <TirbeoInput id="tirbeo-login-email" type="email" label="Email" placeholder="you@example.com" value={email} onChange={onEmailChange} required fullWidth autoComplete="email" checkExists />
      <TirbeoPassword id="tirbeo-login-password" label="Password" placeholder="password" value={password} onChange={onPasswordChange} required fullWidth minLength={8} />
      <TirbeoButton type="submit" onClick={onSubmit} loading={loading}>{submitLabel}</TirbeoButton>
    </div>
  );
}

export interface TirbeoRegisterFormProps {
  email: string;
  username: string;
  password: string;
  name: string;
  termsAccepted: boolean;
  onEmailChange: (v: string) => void;
  onUsernameChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onNameChange: (v: string) => void;
  onTermsChange: (v: boolean) => void;
  onSubmit: () => void;
  loading?: boolean;
}

export function TirbeoRegisterForm({ email, username, password, name, termsAccepted, onEmailChange, onUsernameChange, onPasswordChange, onNameChange, onTermsChange, onSubmit, loading = false }: TirbeoRegisterFormProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };
  const submitStyle: React.CSSProperties = { height: 48, borderRadius: 14, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, fontSize: 15, cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.6 : 1 };
  return (
    <div style={panelStyle}>
      <TirbeoInput type="name" label="Full name" placeholder="Ada" value={name} onChange={onNameChange} required fullWidth autoComplete="name" />
      <TirbeoInput type="email" label="Email" placeholder="you@example.com" value={email} onChange={onEmailChange} required fullWidth autoComplete="email" checkExists />
      <TirbeoInput type="username" label="Username" placeholder="ada" value={username} onChange={onUsernameChange} required fullWidth autoComplete="username" checkExists minLength={3} maxLength={20} />
      <TirbeoPassword label="Password" placeholder="password" value={password} onChange={onPasswordChange} required fullWidth minLength={8} />
      <TirbeoCheckbox checked={termsAccepted} onChange={onTermsChange} label="I agree to the Terms of Service and Privacy Policy" />
      <TirbeoButton type="submit" onClick={onSubmit} loading={loading}>Create account</TirbeoButton>
    </div>
  );
}

export interface TirbeoForgotPasswordProps {
  email: string;
  onEmailChange: (v: string) => void;
  onSubmit: () => void;
  sending?: boolean;
  sent?: boolean;
}

export function TirbeoForgotPassword({ email, onEmailChange, onSubmit, sending = false, sent = false }: TirbeoForgotPasswordProps) {
  const sentStyle: React.CSSProperties = { fontSize: 14, color: 'var(--success)', textAlign: 'center', padding: 12, background: 'var(--surface-2)', borderRadius: 12, border: '1px solid var(--success)' };
  const submitStyle: React.CSSProperties = { height: 48, borderRadius: 14, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, fontSize: 15, cursor: sending ? 'not-allowed' : 'pointer' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {sent ? <div style={sentStyle}>Reset link sent to {email}</div> : null}
      <TirbeoInput type="email" label="Email" placeholder="you@example.com" value={email} onChange={onEmailChange} required fullWidth autoComplete="email" disabled={sending || sent} />
      <TirbeoButton type="button" onClick={onSubmit} loading={sending} disabled={sending || sent}>Send reset link</TirbeoButton>
    </div>
  );
}

export interface TirbeoResetPasswordProps {
  password: string;
  confirm: string;
  onPasswordChange: (v: string) => void;
  onConfirmChange: (v: string) => void;
  onSubmit: () => void;
  loading?: boolean;
}

export function TirbeoResetPassword({ password, confirm, onPasswordChange, onConfirmChange, onSubmit, loading = false }: TirbeoResetPasswordProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };
  const submitStyle: React.CSSProperties = { height: 48, borderRadius: 14, border: 0, background: 'var(--accent)', color: 'var(--accent-contrast)', fontWeight: 700, fontSize: 15, cursor: loading ? 'not-allowed' : 'pointer' };
  const mismatch = confirm.length > 0 && password !== confirm;
  return (
    <div style={panelStyle}>
      <TirbeoPassword label="New password" placeholder="password" value={password} onChange={onPasswordChange} required fullWidth minLength={8} />
      <TirbeoPassword label="Confirm password" placeholder="password" value={confirm} onChange={onConfirmChange} required fullWidth minLength={8} />
      {mismatch ? <div style={{ fontSize: 13, color: 'var(--danger)' }}>Passwords do not match</div> : null}
      <TirbeoButton type="submit" onClick={onSubmit} loading={loading}>Reset password</TirbeoButton>
    </div>
  );
}

export interface TirbeoOTPVerificationProps {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (code: string) => void;
  length?: number;
  autoSubmit?: boolean;
  email?: string;
}

export function TirbeoOTPVerification({ value, onChange, onComplete, length = 6, autoSubmit = true, email }: TirbeoOTPVerificationProps) {
  const complete = value.length >= length;
  React.useEffect(() => { if (autoSubmit && complete) onComplete?.(value); }, [autoSubmit, complete, value, onComplete]);
  const boxStyle: React.CSSProperties = { display: 'flex', gap: 8 };
  const digitStyle: React.CSSProperties = { width: 46, height: 54, textAlign: 'center', fontSize: 20, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ textAlign: 'center', fontSize: 14, color: 'var(--muted)' }}>Enter the code sent to {email}</div>
      <div style={boxStyle}>
        {Array.from({ length }, (_, i) => (
          <input
            key={i}
            className="tb-control"
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            value={value[i] ?? ''}
            onChange={(e) => { const next = value.slice(0, i) + e.target.value.replace(/\D/g, '').slice(-1) + value.slice(i + 1); onChange(next); }}
            style={digitStyle}
          />
        ))}
      </div>
      <TirbeoButton type="button" onClick={() => { if (complete) onComplete?.(value); }}>Verify</TirbeoButton>
    </div>
  );
}

export interface TirbeoSocialLoginProps {
  providers?: Array<'google' | 'github' | 'discord'>;
  onProvider?: (provider: 'google' | 'github' | 'discord') => void;
  disabled?: boolean;
}

export function TirbeoSocialLogin({ providers = ['google', 'github', 'discord'], onProvider, disabled = false }: TirbeoSocialLoginProps) {
  const providerStyle: React.CSSProperties = { height: 46, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', fontWeight: 600, fontSize: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: disabled ? 'not-allowed' : 'pointer' };
  const items = providers.map((p) => (
    <button key={p} type="button" disabled={disabled} onClick={() => onProvider?.(p)} style={providerStyle}>
      <span style={{ width: 18, textAlign: 'center', fontWeight: 700 }}>{p}</span>
      <span style={{ fontWeight: 600 }}>{p}</span>
    </button>
  ));
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{items}</div>;
}

export interface TirbeoPasswordStrengthProps { value?: string; show?: boolean }
export function TirbeoPasswordStrength({ value, show = true }: TirbeoPasswordStrengthProps) {
  const strength = React.useMemo(() => {
    const v = value ?? '';
    if (!v) return { score: 0, label: 'Too short', percent: 0 };
    let points = 0;
    if (v.length >= 8) points += 1;
    if (v.length >= 12) points += 1;
    if (/[a-z]/.test(v) && /[A-Z]/.test(v)) points += 1;
    if (/[0-9]/.test(v)) points += 1;
    if (/[^A-Za-z0-9]/.test(v)) points += 1;
    const score = Math.min(4, Math.max(0, points - 1)) as 0 | 1 | 2 | 3 | 4;
    const labels = ['Weak', 'Fair', 'Good', 'Strong', 'Excellent'];
    return { score, label: labels[score], percent: [15, 40, 65, 85, 100][score] };
  }, [value]);
  const colors = ['var(--danger)', 'var(--danger)', 'var(--accent)', 'var(--success)', 'var(--success)'];
  const trackStyle: React.CSSProperties = { width: '100%', height: 6, borderRadius: 999, background: 'var(--track)', overflow: 'hidden' };
  const fillStyle: React.CSSProperties = { width: `${strength.percent}%`, height: '100%', borderRadius: 999, background: colors[strength.score] };
  const labelStyle: React.CSSProperties = { fontSize: 12, color: 'var(--muted)' };
  const labelColor = colors[strength.score];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={trackStyle}><div style={fillStyle} /></div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span style={labelStyle}>Strength</span>
        <span style={{ ...labelStyle, color: labelColor, fontWeight: 600 }}>{strength.label}</span>
      </div>
    </div>
  );
}

export interface TirbeoSignupStepperProps { steps: Array<{ id: string; label: string }>; current: number; onChange?: (step: number) => void }
export function TirbeoSignupStepper({ steps, current, onChange }: TirbeoSignupStepperProps) {
  const style: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 0 };
  const itemStyle = (i: number): React.CSSProperties => ({ display: 'flex', alignItems: 'center', gap: 8 });
  const dotStyle = (i: number): React.CSSProperties => ({ width: 28, height: 28, borderRadius: 14, background: i <= current ? 'var(--accent)' : 'var(--surface-2)', color: 'var(--accent-contrast)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 });
  const items = steps.map((s, i) => (
    <React.Fragment key={s.id}>
      <div style={itemStyle(i)}><span style={dotStyle(i)}>{i + 1}</span><span style={{ fontSize: 13, color: 'var(--fg)' }}>{s.label}</span></div>
      {i < steps.length - 1 ? <div style={{ flex: 1, height: 2, background: i < current ? 'var(--accent)' : 'var(--border)', margin: '0 8px' }} /> : null}
    </React.Fragment>
  ));
  return <div style={style}>{items}</div>;
}

export interface TirbeoProfileSetupProps {
  name: string;
  username: string;
  dob: string;
  gender: string;
  onNameChange: (v: string) => void;
  onUsernameChange: (v: string) => void;
  onDobChange: (v: string) => void;
  onGenderChange: (v: string) => void;
}

export function TirbeoProfileSetup({ name, username, dob, gender, onNameChange, onUsernameChange, onDobChange, onGenderChange }: TirbeoProfileSetupProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };
  const fields: Array<{ id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean }> = [
    { id: 'name', label: 'Full name', value: name, onChange: onNameChange, placeholder: 'Ada' },
    { id: 'username', label: 'Username', value: username, onChange: onUsernameChange, placeholder: 'ada' },
    { id: 'dob', label: 'Birthday', value: dob, onChange: onDobChange, placeholder: 'YYYY-MM-DD', multiline: true },
  ];
  return (
    <div style={panelStyle}>
      {fields.map((f) => (f.multiline ? <TirbeoTextarea key={f.id} label={f.label} placeholder={f.placeholder} value={f.value} onChange={f.onChange} rows={2} /> : <TirbeoInput key={f.id} type="text" label={f.label} placeholder={f.placeholder} value={f.value} onChange={f.onChange} />))}
      <TirbeoDropdown label="Gender" placeholder="Select gender" value={gender} onChange={(v) => onGenderChange(String(v ?? ''))} options={[{ label: 'Female', value: 'female' }, { label: 'Male', value: 'male' }, { label: 'Non-binary', value: 'non-binary' }, { label: 'Prefer not to say', value: 'private' }]} />
    </div>
  );
}

export interface TirbeoGenderModalProps {
  open: boolean;
  onClose?: () => void;
  value?: string;
  onChange?: (v: string) => void;
}

export function TirbeoGenderModal({ open, onClose, value, onChange }: TirbeoGenderModalProps) {
  const options = [
    { label: 'Female', value: 'female' },
    { label: 'Male', value: 'male' },
    { label: 'Non-binary', value: 'non-binary' },
    { label: 'Prefer not to say', value: 'private' },
  ];
  const modal = (
    <TirbeoModal open={open} onClose={onClose} title="How do you identify?" size="sm">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {options.map((o) => (
          <button key={o.value} type="button" onClick={() => { onChange?.(o.value); onClose?.(); }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 14, border: `1px solid ${value === o.value ? 'var(--accent)' : 'var(--border)'}`, background: value === o.value ? 'var(--accent-soft)' : 'var(--surface)', color: 'var(--fg)', fontSize: 14, fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
            <span style={{ flex: 1 }}>{o.label}</span>
            {value === o.value ? <Check size={16} /> : null}
          </button>
        ))}
      </div>
    </TirbeoModal>
  );
  return <>{modal}</>;
}

export interface TirbeoBirthdayPickerProps {
  value?: string;
  onChange?: (v: string) => void;
  minDate?: string;
  maxDate?: string;
}

export function TirbeoBirthdayPicker({ value, onChange, minDate, maxDate }: TirbeoBirthdayPickerProps) {
  const inputStyle: React.CSSProperties = { height: 44, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)', padding: '0 12px', fontSize: 14, width: '100%' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label className="tb-label">Birthday</label>
      <input type="date" className="tb-control" value={value} min={minDate} max={maxDate} onChange={(e) => onChange?.(e.target.value)} style={inputStyle} />
    </div>
  );
}

export interface TirbeoWorkDetailsProps {
  role?: string;
  company?: string;
  onChange?: (values: { role?: string; company?: string }) => void;
}

export function TirbeoWorkDetails({ role, company, onChange }: TirbeoWorkDetailsProps) {
  const panelStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };
  const fields: Array<{ id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string }> = [
    { id: 'role', label: 'Role', value: role ?? '', onChange: (v) => onChange?.({ role: v, company }) },
    { id: 'company', label: 'Company', value: company ?? '', onChange: (v) => onChange?.({ role, company: v }) },
  ];
  return (
    <div style={panelStyle}>
      {fields.map((f) => (
        <div key={f.id}>
          <label className="tb-label">{f.label}</label>
          <TirbeoInput type="text" value={f.value} onChange={f.onChange} placeholder={f.placeholder} />
        </div>
      ))}
    </div>
  );
}

export interface TirbeoTermsCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}

export function TirbeoTermsCheckbox({ checked, onChange, label = 'I agree to the Terms of Service and Privacy Policy' }: TirbeoTermsCheckboxProps) {
  return <TirbeoCheckbox checked={checked} onChange={onChange} label={label} />;
}

