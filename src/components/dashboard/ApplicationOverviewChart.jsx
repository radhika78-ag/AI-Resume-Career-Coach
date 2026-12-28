import React from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { ArrowUpRight, Briefcase } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import EmptyState from '../common/EmptyState';

const STATUS_META = [
  { key: 'Applied', color: '#E88EAF', tone: 'pink' },
  { key: 'Assessment', color: '#E9A23B', tone: 'warning' },
  { key: 'Interview', color: '#D65D8B', tone: 'primary' },
  { key: 'Offer', color: '#20A486', tone: 'success' },
  { key: 'Rejected', color: '#E56B79', tone: 'error' },
];

export default function ApplicationOverviewChart({ counts = {}, totalCount = 0 }) {
  const data = STATUS_META.map((meta) => ({
    name: meta.key,
    count: counts[meta.key] || 0,
    color: meta.color,
    tone: meta.tone,
  }));

  return (
    <Card className="h-full flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold text-brand-plum">Application Overview</h3>
          <p className="text-xs text-brand-muted mt-0.5">
            {totalCount} tracked {totalCount === 1 ? 'opportunity' : 'opportunities'}
          </p>
        </div>
        <Link
          to="/applications"
          className="inline-flex items-center gap-1 text-xs font-bold text-brand-deep hover:text-brand-primary"
        >
          Tracker
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {totalCount === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No job applications added yet."
          description="Add your first application in the tracker to see pipeline analytics here."
        />
      ) : (
        <div className="h-[195px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 6, left: -26, bottom: 0 }}>
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#887783' }}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#887783' }}
              />
              <Tooltip
                cursor={{ fill: '#FFF5F8' }}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#F1DDE5',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="count" name="Applications" radius={[8, 8, 4, 4]} maxBarSize={38}>
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-2 border-t border-brand-border/70">
        {data.map((item) => (
          <Badge key={item.name} tone={item.tone}>
            {item.name}: {item.count}
          </Badge>
        ))}
      </div>
    </Card>
  );
}
