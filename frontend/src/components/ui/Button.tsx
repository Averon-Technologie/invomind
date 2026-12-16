import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { ChevronRight, type LucideIcon } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'link';
type Size = 'xs' | 'sm' | 'md';

interface Shared {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  chevron?: boolean;
  /** Square button holding only an icon; pass aria-label. */
  iconOnly?: boolean;
  children?: ReactNode;
}

const BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-night hover:bg-accent-hover',
  secondary: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
  danger: 'border border-line-strong bg-surface text-signal-bad hover:bg-sunken',
  ghost: 'text-ink-2 hover:bg-sunken hover:text-ink',
  link: 'text-accent hover:text-accent-hover hover:underline',
};

// Fixed heights on the 4px grid so every button in a row lines up.
const SIZES: Record<Size, string> = {
  xs: 'h-6 px-3 text-xs',
  sm: 'h-8 px-4 text-xs',
  md: 'h-10 px-5 text-sm',
};
const SQUARE: Record<Size, string> = { xs: 'h-6 w-6', sm: 'h-8 w-8', md: 'h-10 w-10' };

function classes(variant: Variant, size: Size, className: string, iconOnly = false) {
  if (variant === 'link') return `${BASE} ${VARIANTS.link} text-xs ${className}`;
  // Smallest buttons sit in table rows, so they use the control radius instead of a pill.
  const radius = variant === 'ghost' || size === 'xs' || iconOnly ? 'rounded-lg' : 'rounded-full';
  const box = iconOnly ? SQUARE[size] : SIZES[size];
  return `${BASE} ${VARIANTS[variant]} ${radius} ${box} ${className}`;
}

function Inner({ icon: Icon, chevron, children }: Pick<Shared, 'icon' | 'chevron' | 'children'>) {
  return (
    <>
      {Icon && <Icon size={16} strokeWidth={1.5} />}
      {children}
      {chevron && <ChevronRight size={16} strokeWidth={1.5} className="-mr-1" />}
    </>
  );
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  chevron,
  iconOnly,
  className = '',
  children,
  type = 'button',
  ...rest
}: Shared & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={classes(variant, size, className, iconOnly)} {...rest}>
      <Inner icon={icon} chevron={chevron}>
        {children}
      </Inner>
    </button>
  );
}

export function ButtonLink({
  variant = 'secondary',
  size = 'md',
  icon,
  chevron,
  iconOnly,
  className = '',
  children,
  ...rest
}: Shared & LinkProps) {
  return (
    <Link className={classes(variant, size, className, iconOnly)} {...rest}>
      <Inner icon={icon} chevron={chevron}>
        {children}
      </Inner>
    </Link>
  );
}

/** Class for a tab or segmented-control button. */
export function tabClass(active: boolean) {
  return `inline-flex h-8 items-center gap-2 rounded-lg px-3 text-xs font-medium transition-colors ${
    active ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
  }`;
}
