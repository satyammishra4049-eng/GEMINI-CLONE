'use client';

import React, { useRef } from 'react';
import { Mic, Plus, ChevronDown } from 'lucide-react';

interface ChatInputProps {
  prompt: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onFileSelect: (file: File) => void;
  onVoice: () => void;
  disabled: boolean;
  isListening?: boolean;
  selectedModel: string;
  onModelChange: (model: string) => void;
}

const MODELS = [
  { value: 'gemini-flash-latest', label: 'Flash' },
  { value: 'gemini-pro', label: 'Pro' },
  { value: 'gemini-advanced', label: 'Advanced' }
];

const ChatInput: React.FC<ChatInputProps> = ({
  prompt,
  onChange,
  onSubmit,
  onFileSelect,
  onVoice,
  disabled,
  isListening,
  selectedModel,
  onModelChange
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      onSubmit();
    }
  };

  const modelLabel = MODELS.find((m) => m.value === selectedModel)?.label ?? 'Flash';

  return (
    <div className="relative z-20 mx-auto w-full max-w-2xl px-4 pb-6 pt-2 sm:px-6">
      <div className="gemini-pill">
        <button
          type="button"
          className="gemini-icon-btn shrink-0"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Attach file"
        >
          <Plus size={22} strokeWidth={1.75} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="*/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onFileSelect(file);
          }}
        />

        <input
          type="text"
          value={prompt}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Gemini"
          disabled={disabled}
          className="min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-neutral-500"
        />

        <label className="relative shrink-0 cursor-pointer rounded-full px-2 py-1.5 text-sm text-neutral-400 hover:text-neutral-200">
          <span className="flex items-center gap-0.5">
            {modelLabel}
            <ChevronDown size={15} />
          </span>
          <select
            value={selectedModel}
            onChange={(e) => onModelChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label="Model"
          >
            {MODELS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className={`gemini-icon-btn shrink-0 ${isListening ? '!bg-orange-500/25 !text-orange-400' : ''}`}
          onClick={onVoice}
          disabled={disabled}
          aria-label="Voice input"
        >
          <Mic size={20} strokeWidth={1.75} />
        </button>
      </div>
      <p className="mt-2 text-center text-[11px] text-neutral-600">
        Gemini can make mistakes — check important info.
      </p>
    </div>
  );
};

export default ChatInput;
