'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { api, setStoredToken } from '../../../services/api';

function AuthSuccessInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { setSession } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      setError('Missing authentication token.');
      return;
    }

    const complete = async () => {
      try {
        setStoredToken(token);
        const { user } = await api.getAuthUser();
        if (!user) throw new Error('User not found');
        setSession(token, user);
        router.replace('/');
      } catch {
        setError('Could not complete sign in. Please try again.');
      }
    };

    void complete();
  }, [searchParams, setSession, router]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gemini-black px-4 text-center text-red-300">
        {error}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-gemini-black text-neutral-400">
      <Loader2 className="animate-spin text-orange-400" size={28} />
      <p className="text-sm">Completing Google sign in…</p>
    </div>
  );
}

export default function AuthSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gemini-black">
          <Loader2 className="animate-spin text-orange-400" size={28} />
        </div>
      }
    >
      <AuthSuccessInner />
    </Suspense>
  );
}
