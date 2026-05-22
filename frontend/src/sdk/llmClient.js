function redactPII(text) {
  return text
    .replace(/\b[\w.-]+@[\w.-]+\.\w{2,}\b/g, '[EMAIL]')
    .replace(/\b\d{10}\b/g, '[PHONE]')
    .replace(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g, '[PHONE]')
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\b/g, '[CARD]');
}

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

export class AbortController {
  constructor() {
    this._aborted = false;
    this._listeners = [];
  }
  get aborted() {
    return this._aborted;
  }
  abort() {
    this._aborted = true;
    this._listeners.forEach((fn) => fn());
  }
  onAbort(fn) {
    this._listeners.push(fn);
  }
}

export class LLMClient {
  constructor(opts = {}) {
    this.provider = opts.provider || 'groq';
    this.model = opts.model || 'llama-3.3-70b-versatile';
    this.ingestionUrl = opts.ingestionUrl || 'http://localhost:3001';
    this.apiKey =
      opts.apiKey ||
      (typeof window !== 'undefined' ? import.meta.env.VITE_GROQ_API_KEY : null);
  }

  async chat({ sessionId, messages, onToken, onComplete, signal }) {
    const isNew = !sessionId;
    const logSessionId = sessionId || uuid();
    const startTime = Date.now();
    const lastUserMessage = messages.filter((m) => m.role === 'user').pop()?.content || '';
    let fullText = '';
    let cancelled = false;

    if (signal) {
      signal.onAbort(() => {
        cancelled = true;
      });
    }

    try {
      const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
          stream: true,
        }),
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        throw new Error(`Groq API error ${response.status}: ${errBody}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        if (cancelled) {
          reader.cancel();
          break;
        }
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            if (data === '[DONE]') continue;
            try {
              const parsed = JSON.parse(data);
              const token = parsed.choices?.[0]?.delta?.content || '';
              if (token && onToken) onToken(token);
              fullText += token;
            } catch {
              // skip malformed SSE chunks
            }
          }
        }
      }

      const latency = Date.now() - startTime;
      const inputTokens = Math.ceil(
        messages.reduce((sum, m) => sum + m.content.length, 0) / 4
      );
      const outputTokens = Math.ceil(fullText.length / 4);

      if (!cancelled && onComplete) {
        onComplete(fullText);
      }

      // For new conversations: create in DB, save messages, use returned id
      if (isNew && fullText) {
        try {
          const conv = await fetch(`${this.ingestionUrl}/conversations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: lastUserMessage.slice(0, 60) }),
          }).then((r) => r.json());

          if (conv.id) {
            sessionId = conv.id;
            await this._saveMessages(conv.id, [
              { role: 'user', content: lastUserMessage },
              { role: 'assistant', content: fullText },
            ]);
          }
        } catch {}
      } else if (sessionId && fullText) {
        // Save messages for existing conversations
        await this._saveMessages(sessionId, [
          { role: 'user', content: lastUserMessage },
          { role: 'assistant', content: fullText },
        ]);
      }

      // Fire-and-forget log (never blocks UI)
      this._log({
        sessionId: sessionId || logSessionId,
        latency,
        inputTokens,
        outputTokens,
        status: cancelled ? 'error' : 'success',
        errorMessage: cancelled ? 'cancelled' : null,
        lastUserMessage,
        fullText,
      });

      return { sessionId: sessionId || logSessionId, text: fullText };
    } catch (err) {
      const latency = Date.now() - startTime;

      if (onComplete) {
        onComplete('');
      }

      this._log({
        sessionId: logSessionId,
        latency,
        inputTokens: 0,
        outputTokens: 0,
        status: 'error',
        errorMessage: err.message,
        lastUserMessage,
        fullText: '',
      });

      throw err;
    }
  }

  _log({ sessionId, latency, inputTokens, outputTokens, status, errorMessage, lastUserMessage, fullText }) {
    const inputPreview = redactPII(lastUserMessage.slice(0, 200));
    const outputPreview = redactPII(fullText.slice(0, 200));

    fetch(`${this.ingestionUrl}/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: sessionId,
        model: this.model,
        provider: this.provider,
        latency_ms: latency,
        input_tokens: inputTokens,
        output_tokens: outputTokens,
        status,
        error_message: errorMessage,
        input_preview: inputPreview,
        output_preview: outputPreview,
        timestamp: new Date().toISOString(),
      }),
    }).catch(() => {});
  }

  async _saveMessages(conversationId, msgs) {
    for (const msg of msgs) {
      try {
        await fetch(
          `${this.ingestionUrl}/conversations/${conversationId}/messages`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: msg.role, content: msg.content }),
          }
        );
      } catch {}
    }
  }
}
