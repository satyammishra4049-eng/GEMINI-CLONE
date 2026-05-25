'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { ChatSummary } from '../store/useChatStore';
import { Plus, X, Pin } from 'lucide-react';

interface SidebarProps {
  open: boolean;
  chats: ChatSummary[];
  activeChatId: string | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ open, chats, activeChatId, onSelect, onClose }) => (
  <AnimatePresence>
    {open ? (
      <>
        <motion.div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:bg-black/40"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        />
        <motion.aside
          className="fixed left-[72px] top-0 z-50 flex h-full w-[min(320px,85vw)] flex-col border-r border-gemini-line bg-gemini-surface/95 backdrop-blur-xl"
          initial={{ x: -24, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -24, opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        >
          <div className="flex items-center justify-between border-b border-gemini-line px-5 py-4">
            <h2 className="text-lg font-medium text-white">Recent chats</h2>
            <div className="flex gap-2">
              <button
                type="button"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-500 text-white hover:bg-orange-400"
                onClick={() => {
                  onSelect(null);
                  onClose();
                }}
                aria-label="New chat"
              >
                <Plus size={18} />
              </button>
              <button
                type="button"
                className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 hover:bg-gemini-elevated hover:text-white"
                onClick={onClose}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="gemini-scroll flex-1 space-y-1 overflow-y-auto p-3">
            {chats.length ? (
              chats.map((chat) => (
                <button
                  key={chat._id}
                  type="button"
                  onClick={() => {
                    onSelect(chat._id);
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition ${
                    activeChatId === chat._id
                      ? 'bg-orange-500/15 text-orange-100 ring-1 ring-orange-500/30'
                      : 'text-neutral-300 hover:bg-gemini-elevated'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{chat.title}</p>
                    <p className="mt-0.5 truncate text-xs text-neutral-500">{chat.model}</p>
                  </div>
                  {chat.pinned ? <Pin size={14} className="shrink-0 text-orange-400" /> : null}
                </button>
              ))
            ) : (
              <p className="px-3 py-8 text-center text-sm text-neutral-500">No chats yet. Start below.</p>
            )}
          </div>
        </motion.aside>
      </>
    ) : null}
  </AnimatePresence>
);

export default Sidebar;
