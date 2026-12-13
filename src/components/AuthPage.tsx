import React, { useState } from 'react';
import { Droplets, ShieldCheck, ArrowRight, Loader2, UserCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface AuthPageProps {
  onGuestLogin: (guestEmail: string) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onGuestLogin }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() || email.split('@')[0] },
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setMessage('Account created! Please check your email to confirm your address, or sign in below.');
          setMode('login');
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guestEmail.trim();
    if (!trimmed) return;
    setGuestLoading(true);
    setError(null);

    try {
      const { error: anonError } = await supabase.auth.signInAnonymously({
        options: {
          data: {
            full_name: trimmed.split('@')[0],
            guest_email: trimmed,
            is_guest: true,
          },
        },
      });
      if (anonError) {
        // Fallback to local guest session when anonymous auth is disabled on the project
        onGuestLogin(trimmed);
      } else {
        onGuestLogin(trimmed);
      }
    } catch {
      onGuestLogin(trimmed);
    } finally {
      setGuestLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col justify-between p-6 md:p-10">
      <header className="flex items-center justify-between max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shadow-sm">
            <Droplets className="w-5 h-5" />
          </div>
          <div>
            <span className="font-display text-2xl font-bold tracking-tight text-on-surface">
              BWSSD<span className="text-water-pipe">.ai</span>
            </span>
            <p className="text-xs text-outline">Bengaluru Water Supply &amp; Smart Detection</p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-xs text-on-surface-variant bg-surface-container-low px-3 py-1.5 rounded-full border border-outline-variant">
          <ShieldCheck className="w-3.5 h-3.5 text-status-normal" />
          <span>Indiranagar DMA Prototype</span>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto my-8 grid md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-6 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container text-on-surface-variant text-xs font-medium">
            <span className="w-2 h-2 rounded-full bg-water-pipe" />
            Digital Twin &amp; Damage Detection
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-on-surface leading-tight">
            Unified Pipeline Monitoring &amp; Hardware Simulation
          </h1>
          <p className="text-on-surface-variant text-base leading-relaxed">
            Monitor Indiranagar&apos;s interconnected water distribution network across 88 pipeline segments,
            evaluate flow, pressure, and vibration telemetry, and verify maintenance repairs in real time.
          </p>
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="bg-surface-container-lowest p-3.5 rounded-xl border border-outline-variant/60">
              <div className="font-display text-2xl font-bold text-on-surface">88</div>
              <div className="text-xs text-outline">Pipeline Segments</div>
            </div>
            <div className="bg-surface-container-lowest p-3.5 rounded-xl border border-outline-variant/60">
              <div className="font-display text-2xl font-bold text-water-pipe">~500m</div>
              <div className="text-xs text-outline">Sensor Spacing</div>
            </div>
            <div className="bg-surface-container-lowest p-3.5 rounded-xl border border-outline-variant/60">
              <div className="font-display text-2xl font-bold text-status-normal">30 min</div>
              <div className="text-xs text-outline">Eval Cycle</div>
            </div>
          </div>
        </div>

        <div className="md:col-span-6">
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-7 md:p-8 shadow-sm max-w-md mx-auto w-full">
            <div className="flex rounded-lg bg-surface-container p-1 mb-6">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); setMessage(null); }}
                className={`flex-1 py-2 text-sm font-semibold rounded-md transition ${
                  mode === 'login'
                    ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('signup'); setError(null); setMessage(null); }}
                className={`flex-1 py-2 text-sm font-semibold rounded-md transition ${
                  mode === 'signup'
                    ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                Create Account
              </button>
            </div>

            <h2 className="font-display text-2xl font-bold text-on-surface mb-1">
              {mode === 'login' ? 'Welcome back' : 'Register staff account'}
            </h2>
            <p className="text-sm text-outline mb-5">
              {mode === 'login'
                ? 'Sign in to access the User Portal and Hardware Simulation.'
                : 'All authenticated staff share full operational and simulation access.'}
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-status-critical-container text-on-status-critical-container text-sm border border-error/20">
                {error}
              </div>
            )}
            {message && (
              <div className="mb-4 p-3 rounded-lg bg-status-normal-container text-on-status-normal-container text-sm border border-status-normal/20">
                {message}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Arjun Rao"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="engineer@bwssb.gov.in"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-2.5 px-4 rounded-lg bg-primary text-on-primary font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 transition disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>{mode === 'login' ? 'Sign In to BWSSD.ai' : 'Create Account'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Guest Login with Email */}
            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-outline-variant" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-surface-container-lowest px-3 text-outline font-medium">
                  Or continue as Guest
                </span>
              </div>
            </div>

            <form onSubmit={handleGuestSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                  Guest Email Address
                </label>
                <input
                  type="email"
                  required
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="guest@example.com"
                  className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-water-pipe/40 focus:border-water-pipe"
                />
              </div>
              <button
                type="submit"
                disabled={guestLoading}
                className="w-full py-2.5 px-4 rounded-lg bg-surface-container text-on-surface font-semibold text-sm flex items-center justify-center gap-2 border border-outline-variant hover:bg-secondary/40 transition disabled:opacity-60"
              >
                {guestLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <UserCheck className="w-4 h-4 text-water-pipe" />
                    <span>Guest Login with Email</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto text-xs text-outline flex flex-wrap justify-between gap-2">
        <span>BWSSD.ai Prototype — Simulated sensor telemetry for Indiranagar, Bengaluru</span>
        <span>Shared Backend: Supabase PostgreSQL &amp; Realtime</span>
      </footer>
    </div>
  );
};
