'use client';

import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Login from './Login';

const AuthGate = ({ children }: { children: React.ReactNode }) => {
  const { loading, isAuthenticated, isVerified } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gemini-black text-neutral-400">
        <Loader2 className="animate-spin text-orange-400" size={32} />
        <p className="text-sm">Checking authentication…</p>
      </div>
    );
  }

  if (!isAuthenticated || !isVerified) {
    return <Login />;
  }

  return <>{children}</>;
};

export default AuthGate;
