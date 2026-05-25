import { useCallback, useState } from 'react';
import { api } from '../services/api';
import { ChatMessage } from '../store/useChatStore';

export const useStreamingChat = () => {
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);

  const streamChat = useCallback(async (
    messages: ChatMessage[],
    model: string,
    onChunk: (chunk: string) => void
  ) => {
    setStreamError(null);
    setIsStreaming(true);
    try {
      await api.streamResponse(messages, model, onChunk);
    } catch (error: any) {
      setStreamError(error.message || 'Streaming failed');
    } finally {
      setIsStreaming(false);
    }
  }, []);

  return { isStreaming, streamError, streamChat };
};
