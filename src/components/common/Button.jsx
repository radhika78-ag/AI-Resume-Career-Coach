import React from 'react';

const VARIANTS = {
  primary:
    'bg-brand-primary hover:bg-brand-deep text-white shadow-sm hover:shadow-pink focus-visible:ring-brand-primary/40',
  secondary:
    'bg-brand-light hover:bg-brand-soft/60 text-brand-deep border border-brand-soft/60 focus-visible:ring-brand-soft',
  outline:
    'bg-white hover:bg-brand-blush text-brand-plum border border-brand-border hover:border-brand-dusty/60 focus-visible:ring-brand-soft',
  ghost:
    'bg-transparent hover:bg-brand-light/70 text-brand-plum focus-visible:ring-brand-soft',
  danger:
    'bg-brand-error hover:bg-rose-600 text-white shadow-sm focus-visible:ring-brand-error/40',
  success:
    'bg-brand-success hover:bg-emerald-700 text-white shadow-sm focus-visible:ring-brand-success/40',
  white:
    'bg-white hover:bg-brand-blush text-brand-deep shadow-sm focus-visible:ring-white/50',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs gap-1.5 rounded-[10px]',
  md: 'px-4 py-2.5 text-sm gap-2 rounded-[11px]',
  lg: 'px-6 py-3 text-sm md:text-[15px] gap-2 rounded-[12px]',
  icon: 'p-2 rounded-[10px]',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100 whitespace-nowrap ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && (
        <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
      )}
      {children}
    </button>
  );
}
