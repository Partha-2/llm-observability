import { useState } from 'react';
import ChatWindow from './components/ChatWindow';
import ConversationList from './components/ConversationList';
import Dashboard from './components/Dashboard';

export default function App() {
  const [tab, setTab] = useState('chat');
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const ingestionUrl = import.meta.env.VITE_INGESTION_URL;

  const handleSelectConversation = async (id) => {
    try {
      const res = await fetch(`${ingestionUrl}/conversations/${id}`);
      const data = await res.json();
      if (data.conversation) {
        setSessionId(data.conversation.id);
        setMessages(data.messages || []);
      }
    } catch {}
  };

  const handleNewChat = () => {
    setSessionId(null);
    setMessages([]);
    setTab('chat');
    setRefreshKey((k) => k + 1);
  };

  const handleNewLog = () => {
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="h-screen flex flex-col bg-[#0a0a0a] text-white">
      {/* Header */}
      <header className="border-b border-neutral-800 px-4 py-3 flex items-center gap-4">
        <h1 className="text-lg font-bold">LLM Observability</h1>
        <div className="flex gap-1 ml-4">
          <button
            onClick={() => setTab('chat')}
            className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
              tab === 'chat'
                ? 'bg-blue-600 text-white'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            Chat
          </button>
          <button
            onClick={() => setTab('dashboard')}
            className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
              tab === 'dashboard'
                ? 'bg-blue-600 text-white'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            Dashboard
          </button>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 flex overflow-hidden">
        {tab === 'chat' ? (
          <>
            {/* Left Panel */}
            <div className="w-[280px] border-r border-neutral-800 flex-shrink-0">
              <ConversationList
                selectedId={sessionId}
                onSelect={handleSelectConversation}
                onNewChat={handleNewChat}
                refreshKey={refreshKey}
              />
            </div>

            {/* Right Panel */}
            <div className="flex-1">
              <ChatWindow
                sessionId={sessionId}
                setSessionId={setSessionId}
                messages={messages}
                setMessages={setMessages}
                onNewLog={handleNewLog}
              />
            </div>
          </>
        ) : (
          <div className="flex-1">
            <Dashboard />
          </div>
        )}
      </div>
    </div>
  );
}
