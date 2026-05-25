'use client';

import { motion } from 'framer-motion';
import { ChatSummary, ChatMessage, UserProfile } from '../store/useChatStore';
import MarkdownRenderer from './MarkdownRenderer';
import { Loader2 } from 'lucide-react';
import { getFirstName } from '../utils/getFirstName';

interface ChatPanelProps {
  user: UserProfile | null;
  activeChat: ChatSummary | null;
  messages: ChatMessage[];
  chatWindowRef: React.RefObject<HTMLDivElement>;
  isLoading: boolean;
  streamError: string | null;
}

const ChatPanel: React.FC<ChatPanelProps> = ({
  user,
  messages,
  chatWindowRef,
  isLoading,
  streamError
}) => {
  const firstName = getFirstName(user) || 'User';
  const isEmpty = messages.length === 0 && !isLoading;

  if (isEmpty) {
    return (
      <div className="relative flex flex-1 flex-col items-center justify-center px-6">
        <div className="pointer-events-none absolute inset-0 bg-gemini-glow" aria-hidden />
        <motion.h1
          className="relative z-10 text-center text-[2rem] font-normal leading-tight tracking-tight text-white sm:text-5xl"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          Hello, <span style={{ fontWeight: 'bold' }}>{firstName}</span>
        </motion.h1>
      </div>
    );
  }

  return (
    <div className="gemini-scroll flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        ref={chatWindowRef}
        className="gemini-scroll mx-auto w-full max-w-2xl flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-6"
      >
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[92%] rounded-[1.25rem] px-4 py-3 sm:max-w-[80%] ${
                message.role === 'assistant'
                  ? message.isError
                    ? 'bg-red-950/80 text-red-100 border border-red-500/40'
                    : 'bg-gemini-elevated text-neutral-100'
                  : 'bg-orange-500/15 text-white ring-1 ring-orange-500/20'
              }`}
            >
              {message.role === 'assistant' ? (
                <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-orange-400/80">
                  Gemini
                </span>
              ) : null}
              <MarkdownRenderer content={message.content} />
            </div>
          </div>
        ))}
        {isLoading ? (
          <div className="flex items-center gap-2 pl-1 text-neutral-500">
            <Loader2 className="animate-spin text-orange-400" size={16} />
            <span className="text-sm">Thinking…</span>
          </div>
        ) : null}
        {streamError ? (
          <div className="rounded-2xl border border-red-500/25 bg-red-950/30 px-4 py-3 text-sm text-red-200">
            {streamError}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default ChatPanel;
