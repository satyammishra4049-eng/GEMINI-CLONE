'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Mail, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

type Step = 'auth' | 'verify';

const getFriendlyError = (error: unknown): string => {
  const message = error instanceof Error ? error.message : String(error);
  const normalized = message.toLowerCase();

  if (normalized.includes('unreachable') || normalized.includes('offline')) {
    return '🔴 Server is offline. Please try again shortly.';
  }
  if (normalized.includes('already registered') || normalized.includes('exists')) {
    return '📧 This email is already registered. Try signing in instead.';
  }
  if (normalized.includes('not found') || normalized.includes('no account')) {
    return '❌ No account found with this email. Please register first.';
  }
  if (normalized.includes('password') || normalized.includes('invalid')) {
    return '🔑 Incorrect password. Please try again.';
  }
  if (normalized.includes('fields') || normalized.includes('required')) {
    return '⚠️ Please fill in all fields before submitting.';
  }

  return '⚠️ Something went wrong. Please try again.';
};

const Login = () => {
  const router = useRouter();
  const {
    loginWithGoogle,
    register,
    loginWithEmail,
    sendVerificationCode,
    verifyEmail,
    pendingEmail,
    setPendingEmail,
    isAuthenticated,
    loading: authLoading
  } = useAuth();

  const [step, setStep] = useState<Step>(pendingEmail ? 'verify' : 'auth');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(pendingEmail || '');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace('/');
    }
  }, [authLoading, isAuthenticated, router]);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        const result = await register(name, email, password);
        setStep('verify');
        setInfo(
          result.devCode
            ? `Code sent! Dev code: ${result.devCode}`
            : 'Verification code sent to your email.'
        );
      } else {
        await loginWithEmail(email, password);
        router.replace('/');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Authentication failed';
      if (message.toLowerCase().includes('verify')) {
        setStep('verify');
        setPendingEmail(email);
        setInfo('Please enter the verification code sent to your email.');
      } else {
        setError(getFriendlyError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      await verifyEmail(email, code);
      router.replace('/');
    } catch (err: unknown) {
      setError(getFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await sendVerificationCode(email);
      setInfo(
        result.devCode
          ? `New code sent. Dev code: ${result.devCode}`
          : 'A new verification code was sent.'
      );
    } catch (err: unknown) {
      setError(getFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#0a0a0a] px-4 py-12">
      <div className="pointer-events-none absolute inset-0 bg-gemini-glow" aria-hidden />

      <div className="relative z-10 w-full max-w-md rounded-[1.75rem] border border-gemini-line bg-[#131314] p-8 shadow-glow">
        <div className="mb-8 flex flex-col items-center text-center">
          <Sparkles className="mb-3 h-9 w-9 text-gemini-orange-light" strokeWidth={1.5} />
          <h1 className="text-2xl font-medium text-white">Sign in to Gemini</h1>
          <p className="mt-2 text-sm text-neutral-400">
            {step === 'verify'
              ? 'Enter the 6-digit code we sent to your email'
              : 'Continue with Google or verify your email to start chatting'}
          </p>
        </div>

        {step === 'auth' ? (
          <>
            <button
              type="button"
              onClick={loginWithGoogle}
              className="mb-6 flex w-full items-center justify-center gap-3 rounded-full border border-gemini-line bg-[#1e1e20] py-3 text-sm font-medium text-white transition hover:border-orange-500/40 hover:bg-[#252528]"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="mb-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-gemini-line" />
              <span className="text-xs text-neutral-500">or email</span>
              <div className="h-px flex-1 bg-gemini-line" />
            </div>

            <div className="mb-4 flex rounded-full bg-[#1e1e20] p-1">
              <button
                type="button"
                className={`flex-1 rounded-full py-2 text-sm transition ${
                  mode === 'login' ? 'bg-orange-500 text-white' : 'text-neutral-400'
                }`}
                onClick={() => setMode('login')}
              >
                Sign in
              </button>
              <button
                type="button"
                className={`flex-1 rounded-full py-2 text-sm transition ${
                  mode === 'register' ? 'bg-orange-500 text-white' : 'text-neutral-400'
                }`}
                onClick={() => setMode('register')}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {mode === 'register' ? (
                <input
                  type="text"
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-gemini-line bg-[#1e1e20] px-4 py-3 text-sm text-white outline-none placeholder:text-neutral-500 focus:border-orange-500/50"
                />
              ) : null}
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-2xl border border-gemini-line bg-[#1e1e20] px-4 py-3 text-sm text-white outline-none placeholder:text-neutral-500 focus:border-orange-500/50"
              />
              <input
                type="password"
                placeholder="Password (min 8 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                className="w-full rounded-2xl border border-gemini-line bg-[#1e1e20] px-4 py-3 text-sm text-white outline-none placeholder:text-neutral-500 focus:border-orange-500/50"
              />
              {error ? <p className="text-sm text-red-400">{error}</p> : null}
              {info ? <p className="text-sm text-orange-300/90">{info}</p> : null}
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-gemini-orange py-3 text-sm font-medium text-white transition hover:bg-gemini-orange-light disabled:opacity-60"
              >
                {loading ? <Loader2 className="animate-spin" size={18} /> : <Mail size={18} />}
                {loading ? 'Please wait...' : mode === 'register' ? 'Create account' : 'Sign in with email'}
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-2xl border border-gemini-line bg-[#1e1e20] px-4 py-3 text-sm text-white outline-none focus:border-orange-500/50"
            />
            <input
              type="text"
              inputMode="numeric"
              placeholder="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              required
              maxLength={6}
              className="w-full rounded-2xl border border-gemini-line bg-[#1e1e20] px-4 py-3 text-center text-lg tracking-[0.4em] text-white outline-none focus:border-orange-500/50"
            />
            {error ? <p className="text-sm text-red-400">{error}</p> : null}
            {info ? <p className="text-sm text-orange-300/90">{info}</p> : null}
            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gemini-orange py-3 text-sm font-medium text-white hover:bg-gemini-orange-light disabled:opacity-60"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : null}
              {loading ? 'Please wait...' : 'Verify & continue'}
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={loading}
              className="w-full text-sm text-neutral-400 hover:text-orange-300"
            >
              Resend code
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('auth');
                setPendingEmail(null);
              }}
              className="w-full text-sm text-neutral-500 hover:text-white"
            >
              ← Back to sign in
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default Login;
