import React from 'react';

const TONES = {
  pink: 'bg-brand-light text-brand-deep border-brand-soft/60',
  primary: 'bg-brand-primary text-white border-transparent',
  success: 'bg-[#E7F6F2] text-[#177E66] border-[#B8E6DB]',
  warning: 'bg-[#FDF4E6] text-[#B6781E] border-[#F6DFB5]',
  error: 'bg-[#FDECEF] text-[#C14957] border-[#F7CBD2]',
  neutral: 'bg-[#F7F1F4] text-brand-muted border-brand-border',
  plum: 'bg-brand-plum text-white border-transparent',
};

export default function Badge({ children, tone = 'pink', className = '', dot = false }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${
        TONES[tone] || TONES.pink
      } ${className}`}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />}
      {children}
    </span>
  );
}
