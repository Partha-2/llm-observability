import { useState, useEffect } from 'react';

export default function ConversationList({
  selectedId,
  onSelect,
  onNewChat,
  refreshKey,
}) {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmingId, setConfirmingId] = useState(null);

  const ingestionUrl = import.meta.env.VITE_INGESTION_URL;

  const fetchConversations = async () => {
    try {
      const res = await fetch(`${ingestionUrl}/conversations`);
      const data = await res.json();
      setConversations(data.conversations || []);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, [refreshKey]);

  const handleDelete = async (id) => {
    try {
      await fetch(`${ingestionUrl}/conversations/${id}`, { method: 'DELETE' });
      setConfirmingId(null);
      if (selectedId === id) {
        onNewChat();
      }
      fetchConversations();
    } catch {}
  };

  const formatTime = (ts) => {
    const d = new Date(ts);
    const now = new Date();
    const diff = now - d;
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return d.toLocaleDateString();
  };

  return (
    <div className="h-full flex flex-col bg-neutral-900">
      <div className="p-3 border-b border-neutral-800">
        <button
          onClick={onNewChat}
          className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          + New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-4 text-center text-neutral-500 text-sm">Loading...</div>
        ) : conversations.length === 0 ? (
          <div className="p-4 text-center text-neutral-500 text-sm">No conversations yet</div>
        ) : (
          conversations.map((conv) => (
            <div key={conv.id} className="border-b border-neutral-800">
              <button
                onClick={() => onSelect(conv.id)}
                className={`w-full text-left p-3 hover:bg-neutral-800 transition-colors ${
                  selectedId === conv.id ? 'bg-neutral-800' : ''
                }`}
              >
                <div className="text-sm text-white truncate">
                  {conv.title || 'Untitled'}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-neutral-500">{formatTime(conv.updated_at)}</span>
                  <span className="text-xs text-neutral-600">
                    {conv.message_count} msg{conv.message_count !== 1 ? 's' : ''}
                  </span>
                </div>
              </button>
              <div className="px-3 pb-2">
                {confirmingId === conv.id ? (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-neutral-400">Delete?</span>
                    <button
                      onClick={() => handleDelete(conv.id)}
                      className="text-red-400 hover:text-red-300 font-medium"
                    >
                      Yes
                    </button>
                    <button
                      onClick={() => setConfirmingId(null)}
                      className="text-neutral-500 hover:text-neutral-400"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmingId(conv.id);
                    }}
                    className="text-xs text-neutral-600 hover:text-red-400 transition-colors"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
