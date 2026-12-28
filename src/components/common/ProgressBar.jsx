import React from 'react';
import { motion } from 'framer-motion';

const BAR_COLORS = {
  pink: 'bg-brand-primary',
  deep: 'bg-brand-deep',
  dusty: 'bg-brand-dusty',
  success: 'bg-brand-success',
  warning: 'bg-brand-warning',
  error: 'bg-brand-error',
  gradient: 'bg-pink-gradient',
};

export default function ProgressBar({
  value = 0,
  max = 100,
  color = 'gradient',
  height = 'h-2',
  className = '',
  showLabel = false,
  label = '',
}) {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));

  return (
    <div className={className}>
      {(showLabel || label) && (
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="font-medium text-brand-text">{label}</span>
          <span className="font-semibold text-brand-plum tabular-nums">{pct}%</span>
        </div>
      )}
      <div className={`w-full ${height} rounded-full bg-brand-light overflow-hidden`}>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className={`h-full rounded-full ${BAR_COLORS[color] || BAR_COLORS.gradient}`}
        />
      </div>
    </div>
  );
}
