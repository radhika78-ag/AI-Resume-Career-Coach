import React from 'react';

export default function Card({
  children,
  className = '',
  hover = false,
  highlighted = false,
  padding = 'p-5 sm:p-6',
  ...props
}) {
  return (
    <div
      className={`rounded-[16px] border transition-all duration-200 ${
        highlighted
          ? 'bg-brand-light/70 border-brand-soft/80 shadow-soft'
          : 'bg-white border-brand-border shadow-card'
      } ${
        hover ? 'hover:-translate-y-0.5 hover:shadow-elevated hover:border-brand-soft' : ''
      } ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
