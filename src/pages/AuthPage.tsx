import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  PlayCircle,
  UserCheck,
  X,
} from 'lucide-react';
import { useBaton } from '../context/BatonContext';
import { getRoleLabel } from '../types/baton';
import { BatonLogo, FaithAndHopeBadge } from '../components/BrandLogos';

export const AuthPage: React.FC = () => {
  const { state, supabaseStatus, signInWithEmail, registerTeamMember, quickDemoLogin } =
    useBaton();
  const isProdMode = supabaseStatus.configured;

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(isProdMode ? '' : 'chatura@faithandhope.lk');
  const [password, setPassword] = useState(isProdMode ? '' : 'baton123');
  const [fullName, setFullName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [showGuideModal, setShowGuideModal] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await signInWithEmail(email, password);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error || 'Sign in failed' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await registerTeamMember({ fullName, email, jobTitle, password });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setFullName('');
        setJobTitle('');
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const demoAccounts = state.profiles.filter((p) => p.approvalStatus === 'approved').slice(0, 6);

  return (
    <div className="min-h-screen bg-[#0B3B70] flex flex-col lg:flex-row">
      {/* Left Brand Hero matching brochure */}
      <div className="lg:w-1/2 p-8 sm:p-12 lg:p-16 text-white flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <BatonLogo variant="light" />
          <FaithAndHopeBadge variant="light" size="sm" />
        </div>

        <div className="my-10 space-y-6">
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-blue-200">
            Team Introduction
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight">
            Every piece of work, passed cleanly from hand to hand.
          </h1>
          <p className="text-blue-100 text-sm sm:text-base max-w-lg leading-relaxed">
            BATON is Faith &amp; Hope&apos;s central system for every client brief, monthly plan,
            approval, posting pack, invoice, and receipt — in one place.
          </p>

          {/* Four Steps to Join from Brochure Page 2 */}
          <div className="rounded-2xl bg-white/10 border border-white/15 p-5 space-y-4 max-w-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
                Four Steps to Join
              </span>
              <button
                type="button"
                onClick={() => setShowGuideModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#D9232E] px-3 py-1 text-xs font-bold text-white hover:bg-[#B31923]"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                Step-by-step guide
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {[
                { num: '1', text: 'Register with your work email' },
                { num: '2', text: 'Wait for approval and your roles' },
                { num: '3', text: 'Watch the step-by-step guide' },
                { num: '4', text: 'Work every hand-off in BATON' },
              ].map((step) => (
                <div key={step.num} className="rounded-xl bg-white/5 p-3 border border-white/10">
                  <div className="text-lg font-extrabold text-white">{step.num}</div>
                  <div className="text-blue-100 mt-1 leading-snug">{step.text}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="text-xs text-blue-200/80 flex items-center justify-between">
          <span>If it didn&apos;t happen in BATON, it didn&apos;t happen.</span>
          <span>Faith &amp; Hope Agency OS</span>
        </div>
      </div>

      {/* Right Sign-in / Register Card */}
      <div className="lg:w-1/2 bg-[#F8FAFC] p-6 sm:p-12 flex items-center justify-center">
        <div className="w-full max-w-md space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200 shadow-lg p-6 sm:p-8 space-y-5">
            <div className="flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setFeedback(null);
                }}
                className={`flex-1 rounded-lg py-2 text-xs font-bold transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-[#0B3B70] shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setFeedback(null);
                }}
                className={`flex-1 rounded-lg py-2 text-xs font-bold transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-[#0B3B70] shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Register Work Email
              </button>
            </div>

            {feedback && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  feedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-[#D9232E]'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Work or Client Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="name@faithandhope.lk"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0B3B70] focus:outline-none focus:ring-1 focus:ring-[#0B3B70]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0B3B70] focus:outline-none focus:ring-1 focus:ring-[#0B3B70]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B3B70] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#072950] transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Signing in...' : 'Open BATON'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sanduni Wijeratne"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Work Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="name@faithandhope.lk"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Role / Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Graphic Designer"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Create Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#D9232E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#B31923] transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit Registration for Approval'}
                </button>
              </form>
            )}
          </div>

          {/* Quick Demo Switcher (only shown in offline/demo mode) */}
          {!isProdMode && (
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <UserCheck className="w-4 h-4 text-[#0B3B70]" />
                Quick Demo Access (Faith &amp; Hope Accounts)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => quickDemoLogin(acc.id)}
                    className="text-left rounded-lg border border-slate-200 px-2.5 py-2 hover:border-[#0B3B70] hover:bg-[#E8F0FA]/40 transition-colors"
                  >
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {acc.fullName.split('(')[0].trim()}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {getRoleLabel(acc.roles[0])}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Onboarding Step-by-Step Guide Modal */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full rounded-2xl bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-[#0B3B70]">
                Seven Hand-offs, Every Month — BATON Quick Guide
              </h2>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                { step: '1. Brief', desc: 'Store client strategy, brand guide & files in Clients.' },
                { step: '2. Plan', desc: 'Build monthly strategy, titles, captions & promotion plan.' },
                { step: '3. Greenlight', desc: 'Client approves plan; pipeline pieces & invoice launch automatically.' },
                { step: '4. Produce', desc: 'Creatives upload artwork/videos directly against approved brief & copy.' },
                { step: '5. Approve', desc: 'Creative Head -> AM -> Client sign-off locks the Posting pack.' },
                { step: '6. Post & boost', desc: 'Publisher downloads locked pack, posts live URL, logs boost results.' },
                { step: '7. Report & receipt', desc: 'Finance records payments for auto-receipts; AM exports month-end report.' },
              ].map((s) => (
                <div key={s.step} className="rounded-xl border border-slate-200 p-3 flex gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#D9232E] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">{s.step}</div>
                    <div className="text-slate-600 mt-0.5">{s.desc}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-2 flex items-center justify-between border-t border-slate-100 text-xs">
              {state.agencySettings.onboardingVideoUrl ? (
                <a
                  href={state.agencySettings.onboardingVideoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[#0B3B70] hover:underline"
                >
                  Open training video link ↗
                </a>
              ) : (
                <span className="text-slate-400">
                  Every hand-off is logged in BATON for full clarity.
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-lg bg-[#0B3B70] px-4 py-1.5 font-semibold text-white"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
