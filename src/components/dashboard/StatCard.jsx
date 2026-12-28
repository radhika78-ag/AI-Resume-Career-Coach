import React from 'react';
import { TrendingUp } from 'lucide-react';
import Card from '../common/Card';

export default function StatCard({
  title,
  value,
  subValue,
  trend,
  icon: Icon,
  iconBg = 'bg-brand-light text-brand-primary',
  onClick,
}) {
  return (
    <Card
      hover
      onClick={onClick}
      className={`flex flex-col justify-between gap-3.5 ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-brand-muted uppercase tracking-[0.04em]">
            {title}
          </p>
          <div className="flex items-baseline gap-2 mt-1.5">
            <span className="text-2xl sm:text-[28px] font-extrabold text-brand-plum tabular-nums leading-none">
              {value}
            </span>
            {subValue && (
              <span className="text-xs font-semibold text-brand-muted">{subValue}</span>
            )}
          </div>
        </div>
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${iconBg}`}
        >
          <Icon className="w-5 h-5" />
        </div>
      </div>

      {trend && (
        <div className="flex items-center gap-1.5 text-xs font-medium text-brand-success bg-[#E7F6F2]/75 w-fit px-2.5 py-1 rounded-full">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>{trend}</span>
        </div>
      )}
    </Card>
  );
}
