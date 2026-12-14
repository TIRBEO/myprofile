import type { CSSProperties, ReactNode } from 'react';

export type TirbeoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export type TirbeoVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'link';

export type FieldStatus = 'idle' | 'validating' | 'error' | 'success';

export type Placement = 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';
export type Orientation = 'horizontal' | 'vertical';
export type OptionValue = string | number;

export interface TirbeoOption<T extends OptionValue = string> {
  label: string;
  value: T;
  description?: string;
  icon?: ReactNode;
  disabled?: boolean;
  group?: string;
}

export interface TirbeoBaseProps {
  id?: string;
  name?: string;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
  fullWidth?: boolean;
}

export function cn(
  ...parts: Array<string | false | null | undefined>
): string {
  return parts.filter(Boolean).join(' ');
}
