'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiAuthError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useChatStore, ChatMessage } from '../store/useChatStore';
import IconRail from './IconRail';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import ChatPanel from './ChatPanel';
import ChatInput from './ChatInput';
import SettingsModal from './SettingsModal';
import { sendMessage, getGeminiError, ChatMessage as GeminiChatMessage } from '../utils/gemini';

const ChatApp = () => {
  const { user, logout } = useAuth();
  const {
    chats,
    activeChatId,
    messages,
    prompt,
    model,
    sidebarOpen,
    settingsOpen,
    darkMode,
    setUser,
    setChats,
    selectChat,
    setMessages,
    setPrompt,
    setModel,
    setLoading,
    toggleSidebar,
    toggleSettings,
    setDarkMode
  } = useChatStore();

  const [error, setError] = useState<string | null>(null);
  const [isThinking, setThinking] = useState(false);
  const [isListening, setListening] = useState(false);
  const chatWindowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) setUser(user);
  }, [user, setUser]);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!key || /your[_-]?gemini[_-]?api[_-]?key/i.test(key)) {
      console.error('⚠️ NEXT_PUBLIC_GEMINI_API_KEY is not set or is still a placeholder.');
      console.error('Get your free key at: https://aistudio.google.com/app/apikey');
    } else {
      console.log('✅ Gemini API key loaded');
    }
  }, []);

  useEffect(() => {
    const loadChats = async () => {
      setLoading(true);
      try {
        const { chats: chatList } = await api.getChats();
        setChats(chatList);
        if (chatList.length) selectChat(chatList[0]._id);
      } catch (err: unknown) {
        if (err instanceof ApiAuthError) {
          await logout();
        }
      } finally {
        setLoading(false);
      }
    };
    void loadChats();
  }, [logout, selectChat, setChats, setLoading]);

  const handleFileSelect = async (file: File) => {
    setError(null);
    setThinking(true);
    try {
      await api.uploadFile(file);
      setPrompt(`Please analyze the uploaded file: ${file.name}`);
    } catch (err: unknown) {
      if (err instanceof ApiAuthError) await logout();
      else setError(err instanceof Error ? err.message : 'Could not upload file');
    } finally {
      setThinking(false);
    }
  };

  const handleVoice = () => {
    type SpeechCtor = new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((event: { results: Iterable<{ 0: { transcript: string } }> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };
    const win = window as Window & {
      SpeechRecognition?: SpeechCtor;
      webkitSpeechRecognition?: SpeechCtor;
    };
    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice recognition is not supported in this browser.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join('');
      setPrompt(transcript);
    };

    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
    setListening(true);
  };

  const activeChat = useMemo(
    () => chats.find((chat) => chat._id === activeChatId) || null,
    [chats, activeChatId]
  );

  useEffect(() => {
    if (!chatWindowRef.current) return;
    chatWindowRef.current.scrollTop = chatWindowRef.current.scrollHeight;
  }, [messages, isThinking]);

  const buildHistory = (): GeminiChatMessage[] => {
    return messages
      .filter((message) => !message.isError)
      .slice(-10)
      .map((message) => ({
        role: message.role === 'user' ? 'user' : 'assistant',
        parts: [{ text: message.content }]
      }));
  };

  const handleNewChat = () => {
    selectChat(null);
    setMessages([]);
    setPrompt('');
  };

  const handlePromptSubmit = async () => {
    if (!prompt.trim()) return;
    setError(null);
    setThinking(true);

    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: prompt };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);

    try {
      const history = buildHistory();
      const reply = await sendMessage(prompt, history, model);
      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: reply
      };
      const finalMessages = [...newMessages, assistantMessage];
      setMessages(finalMessages);

      const result = await api.createChat(prompt, model, reply);
      setChats([result.chat, ...chats]);
      selectChat(result.chat._id);
    } catch (err: unknown) {
      if (err instanceof ApiAuthError) {
        await logout();
      } else {
        const errorMessage = err instanceof Error ? getGeminiError(err) : '⚠️ Network error. Check your API key or internet connection.';
        const assistantMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: errorMessage,
          isError: true
        };
        setMessages([...newMessages, assistantMessage]);
      }
    } finally {
      setThinking(false);
      setPrompt('');
    }
  };

  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    setChats([]);
    setMessages([]);
    handleNewChat();
    router.replace('/');
  };

  const panelMessages = useMemo(() => {
    return messages;
  }, [messages]);

  const combinedStreamError = error;

  return (
    <div className={`${darkMode ? 'dark' : ''} h-screen overflow-hidden bg-gemini-black text-white`}>
      <div className="flex h-full">
        <IconRail
          user={user}
          onNewChat={handleNewChat}
          onOpenHistory={toggleSidebar}
          onOpenSettings={toggleSettings}
        />

        <Sidebar
          open={sidebarOpen}
          chats={chats}
          activeChatId={activeChatId}
          onSelect={selectChat}
          onClose={toggleSidebar}
        />

        <div className="relative flex min-w-0 flex-1 flex-col">
          <Topbar user={user} onLogout={handleLogout} />

          <main className="relative flex min-h-0 flex-1 flex-col">
            <ChatPanel
              user={user}
              activeChat={activeChat}
              messages={panelMessages}
              chatWindowRef={chatWindowRef}
              isLoading={isThinking}
              streamError={combinedStreamError}
            />

            <ChatInput
              prompt={prompt}
              onChange={setPrompt}
              onSubmit={handlePromptSubmit}
              onFileSelect={handleFileSelect}
              onVoice={handleVoice}
              disabled={isThinking}
              isListening={isListening}
              selectedModel={model}
              onModelChange={setModel}
            />
          </main>
        </div>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={toggleSettings}
        darkMode={darkMode}
        onThemeChange={setDarkMode}
      />
    </div>
  );
};

export default ChatApp;
