'use client';

import Link from 'next/link';

export default function AuthErrorPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gemini-black px-6 text-center">
      <h1 className="text-xl font-medium text-white">Sign in failed</h1>
      <p className="max-w-sm text-sm text-neutral-400">
        Google authentication did not complete. Check your OAuth credentials and try again.
      </p>
      <Link
        href="/"
        className="rounded-full bg-gemini-orange px-6 py-2.5 text-sm font-medium text-white hover:bg-gemini-orange-light"
      >
        Back to login
      </Link>
    </div>
  );
}
