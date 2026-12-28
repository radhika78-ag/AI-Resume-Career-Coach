import React, { useState, useEffect } from 'react';
import {
  Mic,
  Sparkles,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { backendApi } from '../services/apiService';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import ProgressBar from '../components/common/ProgressBar';
import EmptyState from '../components/common/EmptyState';
import ActiveResumeBanner from '../components/common/ActiveResumeBanner';

export default function MockInterview() {
  const { user, activeLibraryResume, addToast } = useApp();

  const [overrideResumeId, setOverrideResumeId] = useState('');
  const [targetRole, setTargetRole] = useState(user.targetCareer || '');
  const [interviewType, setInterviewType] = useState('Mixed');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [count, setCount] = useState(4);

  const [questions, setQuestions] = useState([]);
  const [usedResume, setUsedResume] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [feedbackByIdx, setFeedbackByIdx] = useState({});

  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!targetRole && user.targetCareer) setTargetRole(user.targetCareer);
  }, [user.targetCareer, targetRole]);

  const handleStart = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setError('');
    setFeedbackByIdx({});
    setAnswer('');
    setCurrentIdx(0);
    try {
      const res = await backendApi.generateInterviewQuestions({
        resumeId: overrideResumeId || undefined,
        targetRole: targetRole.trim(),
        interviewType,
        difficulty,
        count: Number(count),
      });
      setQuestions(Array.isArray(res?.questions) ? res.questions : []);
      setUsedResume(res.usedResume || null);
      addToast(`Generated ${res.questions?.length || 0} grounded interview questions!`, 'success');
    } catch (err) {
      setError(err.message || 'Could not generate interview questions.');
      addToast(err.message || 'Failed to start mock interview.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const currentQuestion = questions[currentIdx] || null;
  const currentFeedback = feedbackByIdx[currentIdx] || null;

  const handleSubmitAnswer = async () => {
    if (!currentQuestion || answer.trim().length < 10) {
      setError('Please enter at least a brief sentence before submitting your answer.');
      return;
    }
    setEvaluating(true);
    setError('');
    try {
      const res = await backendApi.evaluateInterviewAnswer({
        resumeId: overrideResumeId || undefined,
        question: currentQuestion.question,
        userAnswer: answer.trim(),
      });
      setFeedbackByIdx((prev) => ({ ...prev, [currentIdx]: res.feedback }));
      addToast('Answer evaluated!', 'success');
    } catch (err) {
      setError(err.message || 'Could not evaluate your answer.');
      addToast(err.message || 'Evaluation failed.', 'error');
    } finally {
      setEvaluating(false);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setAnswer('');
      setError('');
    }
  };

  const handleReset = () => {
    setQuestions([]);
    setFeedbackByIdx({});
    setAnswer('');
    setCurrentIdx(0);
    setError('');
  };

  const hasResume = Boolean(activeLibraryResume || overrideResumeId);
  const answeredCount = Object.keys(feedbackByIdx).length;

  return (
    <div className="space-y-6">
      <PageHeader
        label="Career Development"
        title="AI Mock Interview Studio"
        description="Generates realistic questions anchored strictly in the actual projects, skills, and experience from your Active Resume."
      />

      <ActiveResumeBanner
        selectedResumeId={overrideResumeId}
        onChangeResumeId={setOverrideResumeId}
        featureLabel="AI Mock Interview"
      />

      {questions.length === 0 ? (
        <Card>
          <form onSubmit={handleStart} className="space-y-4">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-brand-plum mb-1.5">Target Role</label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g., Java Developer"
                  className="w-full px-3 py-2 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-brand-plum mb-1.5">Interview Type</label>
                <select
                  value={interviewType}
                  onChange={(e) => setInterviewType(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
                >
                  <option>Mixed</option>
                  <option>Technical</option>
                  <option>HR / Behavioral</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-brand-plum mb-1.5">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
                >
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-brand-plum mb-1.5">Questions</label>
                <select
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-[11px] border border-brand-border bg-brand-blush/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft"
                >
                  <option value={3}>3 Questions</option>
                  <option value={4}>4 Questions</option>
                  <option value={5}>5 Questions</option>
                  <option value={6}>6 Questions</option>
                </select>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
                <AlertCircle className="w-4 h-4 text-brand-error shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-brand-muted">
                No invented jobs or projects — every question references your actual CV.
              </span>
              <Button type="submit" loading={generating} disabled={!hasResume || generating}>
                <Sparkles className="w-4 h-4" />
                {generating ? 'Preparing Questions...' : 'Start Mock Interview'}
              </Button>
            </div>
          </form>

          <div className="mt-8 pt-6 border-t border-brand-border">
            <EmptyState
              icon={Mic}
              title="Configure your interview session above"
              description="Once started, answer each grounded question and receive objective feedback on relevance, technical depth, and communication."
            />
          </div>
        </Card>
      ) : (
        <div className="space-y-5">
          {/* Progress Header */}
          <Card padding="p-4" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-brand-primary uppercase tracking-wider">
                  Question {currentIdx + 1} of {questions.length}
                </span>
                {usedResume && (
                  <Badge tone="pink">
                    {usedResume.title} · v{usedResume.version || 1}
                  </Badge>
                )}
              </div>
              <div className="w-56">
                <ProgressBar value={Math.round((answeredCount / questions.length) * 100)} height="h-1.5" />
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="w-3.5 h-3.5" />
              New Session
            </Button>
          </Card>

          {/* Active Question Card */}
          <Card highlighted className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">{currentQuestion.category || interviewType}</Badge>
              {currentQuestion.groundedIn && (
                <Badge tone="neutral">Grounded in: {currentQuestion.groundedIn}</Badge>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-brand-plum leading-snug">
              {currentQuestion.question}
            </h2>
            {currentQuestion.hint && (
              <p className="text-xs text-brand-deep bg-white/80 rounded-xl px-3.5 py-2.5 border border-brand-soft/60 flex items-start gap-2">
                <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-brand-primary" />
                <span>{currentQuestion.hint}</span>
              </p>
            )}

            <div className="space-y-3 pt-1">
              <textarea
                rows={5}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                disabled={evaluating}
                placeholder="Type your interview answer here..."
                className="w-full px-4 py-3 text-sm rounded-xl border border-brand-border bg-white focus:outline-none focus:ring-2 focus:ring-brand-soft leading-relaxed"
              />
              {error && (
                <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-[#FDECEF] border border-[#F7CBD2] text-xs text-[#9C2F3D]">
                  <AlertCircle className="w-4 h-4 text-brand-error shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {questions.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setCurrentIdx(i);
                        setAnswer('');
                        setError('');
                      }}
                      className={`w-7 h-7 rounded-lg text-xs font-bold transition-all ${
                        i === currentIdx
                          ? 'bg-brand-primary text-white'
                          : feedbackByIdx[i]
                            ? 'bg-emerald-100 text-brand-success'
                            : 'bg-white border border-brand-border text-brand-muted'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button loading={evaluating} disabled={evaluating} onClick={handleSubmitAnswer}>
                    <Sparkles className="w-4 h-4" />
                    {evaluating ? 'Evaluating...' : 'Submit Answer'}
                  </Button>
                  {currentIdx + 1 < questions.length && (
                    <Button variant="outline" onClick={handleNext}>
                      Next <ArrowRight className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* Evaluation Feedback */}
          {currentFeedback && (
            <Card className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
                {[
                  { label: 'Relevance', val: currentFeedback.scores?.relevance || 0 },
                  { label: 'Technical Depth', val: currentFeedback.scores?.technical || 0 },
                  { label: 'Communication', val: currentFeedback.scores?.communication || 0 },
                ].map((s) => (
                  <div key={s.label} className="p-3 rounded-xl bg-brand-blush/60 border border-brand-border">
                    <div className="flex justify-between text-xs font-bold text-brand-plum mb-1.5">
                      <span>{s.label}</span>
                      <span className="text-brand-primary tabular-nums">{s.val}/100</span>
                    </div>
                    <ProgressBar value={s.val} height="h-1.5" />
                  </div>
                ))}
              </div>

              <div className="grid md:grid-cols-2 gap-4 text-xs">
                <div>
                  <h4 className="font-bold text-brand-plum flex items-center gap-1.5 mb-2">
                    <CheckCircle2 className="w-4 h-4 text-brand-success" /> Strengths
                  </h4>
                  <ul className="space-y-1.5 list-disc pl-4 text-brand-text">
                    {(currentFeedback.strengths || []).map((st, i) => <li key={i}>{st}</li>)}
                  </ul>
                </div>
                <div>
                  <h4 className="font-bold text-brand-plum flex items-center gap-1.5 mb-2">
                    <Lightbulb className="w-4 h-4 text-brand-warning" /> Areas to Improve
                  </h4>
                  <ul className="space-y-1.5 list-disc pl-4 text-brand-text">
                    {(currentFeedback.improvements || []).map((im, i) => <li key={i}>{im}</li>)}
                  </ul>
                </div>
              </div>

              {currentFeedback.suggestedAnswer && (
                <div className="p-4 rounded-xl bg-brand-light/50 border border-brand-soft/60">
                  <div className="text-xs font-bold text-brand-deep mb-1">
                    Suggested Stronger Answer (Grounded in Your Resume)
                  </div>
                  <p className="text-xs text-brand-text leading-relaxed">
                    {currentFeedback.suggestedAnswer}
                  </p>
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
