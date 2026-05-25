import { create } from 'zustand';

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  isError?: boolean;
  timestamp?: string;
};

export type ChatSummary = {
  _id: string;
  title: string;
  model: string;
  pinned: boolean;
};

export type UserProfile = {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  isVerified: boolean;
  oauthProvider?: string;
  preferences: { theme: 'light' | 'dark'; language: string };
  createdAt?: string;
};

interface ChatState {
  user: UserProfile | null;
  chats: ChatSummary[];
  activeChatId: string | null;
  messages: ChatMessage[];
  prompt: string;
  model: string;
  isLoading: boolean;
  sidebarOpen: boolean;
  settingsOpen: boolean;
  darkMode: boolean;
  setUser: (user: UserProfile | null) => void;
  setChats: (chats: ChatSummary[]) => void;
  selectChat: (chatId: string | null) => void;
  setMessages: (messages: ChatMessage[]) => void;
  setPrompt: (prompt: string) => void;
  setModel: (model: string) => void;
  setLoading: (value: boolean) => void;
  toggleSidebar: () => void;
  toggleSettings: () => void;
  setDarkMode: (value: boolean) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  user: null,
  chats: [],
  activeChatId: null,
  messages: [],
  prompt: '',
  model: process.env.NEXT_PUBLIC_DEFAULT_MODEL || 'gemini-flash-latest',
  isLoading: false,
  sidebarOpen: false,
  settingsOpen: false,
  darkMode: true,
  setUser: (user) => set({ user }),
  setChats: (chats) => set({ chats }),
  selectChat: (chatId) => set({ activeChatId: chatId }),
  setMessages: (messages) => set({ messages }),
  setPrompt: (prompt) => set({ prompt }),
  setModel: (model) => set({ model }),
  setLoading: (value) => set({ isLoading: value }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  toggleSettings: () => set((state) => ({ settingsOpen: !state.settingsOpen })),
  setDarkMode: (value) => set({ darkMode: value })
}));
