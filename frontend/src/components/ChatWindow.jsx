import { useState, useRef, useEffect } from 'react';
import { LLMClient, AbortController } from '../sdk/llmClient';

const client = new LLMClient({
  provider: 'groq',
  model: 'llama-3.3-70b-versatile',
  ingestionUrl: import.meta.env.VITE_INGESTION_URL,
});

export default function ChatWindow({ sessionId, setSessionId, messages, setMessages, onNewLog }) {
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamBuffer, setStreamBuffer] = useState('');
  const abortRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamBuffer]);

  const handleSend = async () => {
    if (!input.trim() || streaming) return;

    const userMsg = { role: 'user', content: input };
    setInput('');
    setMessages((prev) => [...prev, userMsg]);
    setStreaming(true);
    setStreamBuffer('');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await client.chat({
        sessionId,
        messages: [...messages, userMsg],
        onToken: (token) => {
          setStreamBuffer((prev) => prev + token);
        },
        onComplete: (fullText) => {
          if (fullText) {
            setMessages((prev) => [...prev, { role: 'assistant', content: fullText }]);
          }
          setStreamBuffer('');
          setStreaming(false);
          if (onNewLog) onNewLog();
        },
        signal: controller,
      });

      if (result.sessionId && !sessionId) {
        setSessionId(result.sessionId);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Error: ${err.message}` },
      ]);
      setStreamBuffer('');
      setStreaming(false);
    }
  };

  const handleStop = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setStreaming(false);
    setStreamBuffer('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full text-neutral-500 text-sm">
            Start a conversation by typing a message below.
          </div>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : 'bg-neutral-800 text-neutral-100'
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {streamBuffer && (
          <div className="flex justify-start">
            <div className="max-w-[80%] rounded-2xl px-4 py-2 text-sm leading-relaxed bg-neutral-800 text-neutral-100">
              {streamBuffer}
              <span className="inline-block w-1.5 h-4 bg-blue-400 ml-0.5 animate-pulse" />
            </div>
          </div>
        )}
        {streaming && !streamBuffer && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-4 py-3 bg-neutral-800 flex gap-1.5">
              <span className="w-2 h-2 bg-neutral-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 bg-neutral-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 bg-neutral-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-neutral-800 p-4">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows={1}
            className="flex-1 bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-3 text-sm text-white placeholder-neutral-500 resize-none focus:outline-none focus:border-blue-500"
            disabled={streaming}
          />
          {streaming ? (
            <button
              onClick={handleStop}
              className="px-4 py-3 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-xl transition-colors"
            >
              Stop
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-700 disabled:text-neutral-500 text-white text-sm font-medium rounded-xl transition-colors"
            >
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
