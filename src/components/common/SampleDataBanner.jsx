import React from 'react';
import { Info } from 'lucide-react';

export default function SampleDataBanner({
  text = 'Demo Mode: Showing clearly labelled sample AI insights stored locally. Ready to connect to Express + Gemini API.',
  className = '',
}) {
  return (
    <div
      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl bg-brand-light/70 border border-brand-soft/70 text-[12px] text-brand-deep ${className}`}
    >
      <Info className="w-3.5 h-3.5 shrink-0 text-brand-primary" />
      <span>{text}</span>
    </div>
  );
}
