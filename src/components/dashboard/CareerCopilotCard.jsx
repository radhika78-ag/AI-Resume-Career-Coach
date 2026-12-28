import React from 'react';
import { Sparkles, ArrowRight, Compass } from 'lucide-react';
import Button from '../common/Button';

export default function CareerCopilotCard({ onGetRecommendations }) {
  return (
    <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#D65D8B] via-[#C24B7C] to-[#A83F70] text-white p-6 sm:p-7 shadow-pink">
      {/* Subtle decorative rings */}
      <div className="pointer-events-none absolute -top-14 -right-12 w-52 h-52 rounded-full bg-white/15 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-16 left-1/3 w-64 h-64 rounded-full bg-[#F5B8CC]/20 blur-3xl" />
      <div className="pointer-events-none absolute top-5 right-8 hidden sm:flex w-16 h-16 rounded-2xl bg-white/10 border border-white/20 items-center justify-center rotate-6">
        <Compass className="w-8 h-8 text-white/80" />
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="max-w-xl space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 border border-white/25 text-[11px] font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            AI CAREER COPILOT
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            Your Career Copilot
          </h2>
          <p className="text-sm text-white/90 leading-relaxed">
            Your career journey deserves a smarter strategy. Let&apos;s see what you can improve
            today based on your resume, roadmap, and target roles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Button variant="white" size="md" onClick={onGetRecommendations}>
            <Sparkles className="w-4 h-4 text-brand-primary" />
            Get AI Recommendations
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
