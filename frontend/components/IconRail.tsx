'use client';

import { PenLine, Search, LayoutGrid, Settings, Sparkles } from 'lucide-react';
import { UserProfile } from '../store/useChatStore';
import UserProfilePopup from './UserProfilePopup';

interface IconRailProps {
  user: UserProfile | null;
  onNewChat: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
}

const IconRail: React.FC<IconRailProps> = ({ user, onNewChat, onOpenHistory, onOpenSettings }) => {
  const initials = user?.name
    ?.split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className="flex w-[72px] shrink-0 flex-col items-center border-r border-gemini-line/80 bg-gemini-black py-4">
      <div className="mb-6 flex h-10 w-10 items-center justify-center">
        <Sparkles className="h-6 w-6 text-orange-400" strokeWidth={1.5} />
      </div>

      <nav className="flex flex-col items-center gap-1">
        <button type="button" className="gemini-icon-btn" onClick={onNewChat} aria-label="New chat" title="New chat">
          <PenLine size={20} strokeWidth={1.75} />
        </button>
        <button type="button" className="gemini-icon-btn" onClick={onOpenHistory} aria-label="Chat history" title="Chats">
          <Search size={20} strokeWidth={1.75} />
        </button>
        <button type="button" className="gemini-icon-btn" aria-label="Explore" title="Explore">
          <LayoutGrid size={20} strokeWidth={1.75} />
        </button>
      </nav>

      <div className="mt-auto flex flex-col items-center gap-2">
        <button type="button" className="gemini-icon-btn" onClick={onOpenSettings} aria-label="Settings">
          <Settings size={20} strokeWidth={1.75} />
        </button>
        <UserProfilePopup />
      </div>
    </aside>
  );
};

export default IconRail;
