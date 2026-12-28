import React from 'react';

export default function PageHeader({ label, title, description, actions, className = '' }) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 ${className}`}
    >
      <div>
        {label && (
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-brand-primary mb-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-primary" />
            {label}
          </div>
        )}
        <h1 className="text-2xl sm:text-[28px] font-extrabold text-brand-plum tracking-tight leading-tight">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-brand-muted mt-1.5 max-w-2xl leading-relaxed">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}
