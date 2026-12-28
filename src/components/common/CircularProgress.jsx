import React from 'react';
import { motion } from 'framer-motion';

export default function CircularProgress({
  value = 0,
  size = 140,
  strokeWidth = 11,
  color = '#D65D8B',
  trackColor = '#FCE7EF',
  label = '',
  sublabel = '',
  idSuffix = 'main',
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`cp-grad-${idSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E88EAF" />
            <stop offset="50%" stopColor="#D65D8B" />
            <stop offset="100%" stopColor="#A83F70" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color === 'gradient' ? `url(#cp-grad-${idSuffix})` : color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span
          className="font-extrabold text-brand-plum tabular-nums leading-none"
          style={{ fontSize: Math.max(16, size * 0.22) }}
        >
          {clamped}%
        </span>
        {label && (
          <span className="text-[11px] font-semibold text-brand-deep mt-1 leading-tight">
            {label}
          </span>
        )}
        {sublabel && (
          <span className="text-[10px] text-brand-muted leading-tight mt-0.5">{sublabel}</span>
        )}
      </div>
    </div>
  );
}
