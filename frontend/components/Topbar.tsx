'use client';

import { Sparkles, LogOut } from 'lucide-react';
import { UserProfile } from '../store/useChatStore';
import { getFirstName } from '../utils/getFirstName';

interface TopbarProps {
  user: UserProfile | null;
  onLogout: () => void;
}

const Topbar: React.FC<TopbarProps> = ({ user, onLogout }) => (
  <header className="flex h-14 shrink-0 items-center justify-between px-5 sm:px-6">
    <div className="flex items-center gap-2.5">
      <Sparkles className="h-6 w-6 text-gemini-orange-light" strokeWidth={1.5} />
      <span className="text-[17px] font-medium text-white">Gemini</span>
    </div>

    <div className="flex items-center gap-3">
      {user ? (
        <span
          className="hidden sm:inline"
          style={{ fontWeight: 'bold', fontSize: '16px' }}
        >
          {getFirstName(user)}
        </span>
      ) : null}
      <button
        type="button"
        className="rounded-full bg-gemini-orange px-4 py-1.5 text-sm font-medium text-white transition hover:bg-gemini-orange-light"
      >
        Upgrade
      </button>
      <button
        type="button"
        onClick={onLogout}
        className="gemini-icon-btn !h-9 !w-9"
        title="Sign out"
      >
        <LogOut size={17} />
      </button>
    </div>
  </header>
);

export default Topbar;
