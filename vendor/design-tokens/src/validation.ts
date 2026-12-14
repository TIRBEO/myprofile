export type ExistsMode = 'signup' | 'login' | 'edit';

export interface ExistsResult {
  exists: boolean;
  message?: string;
}

export type ExistsAdapter = (value: string, mode: ExistsMode) => Promise<ExistsResult>;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const USERNAME_RE = /^[a-zA-Z0-9._]+$/;
export const PHONE_RE = /^\+?[0-9\s().-]{6,20}$/;
export const OTP_RE = /^[0-9]+$/;

export interface UsernameRules {
  minLength?: number;
  maxLength?: number;
}

export function validateEmail(value: string): string | undefined {
  if (!value.trim()) return 'Email is required';
  if (!EMAIL_RE.test(value.trim())) return 'Enter a valid email address';
  return undefined;
}

export function validateName(value: string): string | undefined {
  if (!value.trim()) return 'Name is required';
  if (value.trim().length < 2) return 'Name is too short';
  return undefined;
}

export function validateUsername(value: string, rules: UsernameRules = {}): string | undefined {
  const { minLength = 3, maxLength = 20 } = rules;
  const v = value.trim();
  if (!v) return 'Username is required';
  if (v.length < minLength) return `Username must be at least ${minLength} characters`;
  if (v.length > maxLength) return `Username must be ${maxLength} characters or fewer`;
  if (!USERNAME_RE.test(v)) return 'Use letters, numbers, dots or underscores only';
  if (!/^[a-zA-Z0-9]/.test(v)) return 'Username must start with a letter or number';
  return undefined;
}

export function validatePassword(value: string, minLength = 8): string | undefined {
  if (!value) return 'Password is required';
  if (value.length < minLength) return `Password must be at least ${minLength} characters`;
  return undefined;
}

export function validatePhone(value: string): string | undefined {
  if (!value.trim()) return 'Phone number is required';
  if (!PHONE_RE.test(value.trim())) return 'Enter a valid phone number';
  return undefined;
}

export function validateUrl(value: string): string | undefined {
  if (!value.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol)) return 'Enter a valid URL';
    return undefined;
  } catch {
    return 'Enter a valid URL';
  }
}

export function validateOtp(value: string, length = 6): string | undefined {
  if (!value) return 'Code is required';
  if (!OTP_RE.test(value)) return 'Use numbers only';
  if (value.length !== length) return `Enter the ${length}-digit code`;
  return undefined;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  percent: number;
}

export function getPasswordStrength(value: string): PasswordStrength {
  if (!value) return { score: 0, label: 'Too short', percent: 0 };
  let points = 0;
  if (value.length >= 8) points += 1;
  if (value.length >= 12) points += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) points += 1;
  if (/[0-9]/.test(value)) points += 1;
  if (/[^A-Za-z0-9]/.test(value)) points += 1;
  const score = Math.min(4, Math.max(0, points - 1)) as 0 | 1 | 2 | 3 | 4;
  const labels = ['Weak', 'Fair', 'Good', 'Strong', 'Excellent'];
  return { score, label: labels[score], percent: [15, 40, 65, 85, 100][score] };
}
