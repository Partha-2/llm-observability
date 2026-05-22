import { useState, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const ingestionUrl = import.meta.env.VITE_INGESTION_URL;

  const fetchStats = async () => {
    try {
      const res = await fetch(`${ingestionUrl}/stats`);
      const json = await res.json();
      setData(json);
    } catch {}
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  if (!data) {
    return (
      <div className="flex items-center justify-center h-full text-neutral-500">
        Loading dashboard...
      </div>
    );
  }

  const { stats, hourly } = data;

  const statCards = [
    {
      label: 'Total Requests',
      value: stats.total_requests?.toLocaleString() || '0',
    },
    {
      label: 'Avg Latency (24h)',
      value: stats.avg_latency_24h
        ? `${Math.round(Number(stats.avg_latency_24h))}ms`
        : 'N/A',
    },
    {
      label: 'Error Rate (24h)',
      value: stats.error_rate_24h
        ? `${Number(stats.error_rate_24h).toFixed(1)}%`
        : '0%',
    },
    {
      label: 'Total Tokens (24h)',
      value: stats.tokens_24h
        ? Number(stats.tokens_24h).toLocaleString()
        : '0',
    },
  ];

  const hourlyData = (hourly || []).map((h) => ({
    hour: new Date(h.hour).toLocaleTimeString([], { hour: '2-digit' }),
    avgLatency: Math.round(Number(h.avg_latency) || 0),
    total: Number(h.total) || 0,
    errors: Number(h.errors) || 0,
  }));

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <h2 className="text-xl font-bold text-white">Dashboard</h2>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="bg-neutral-900 border border-neutral-800 rounded-xl p-4"
          >
            <div className="text-xs text-neutral-500 mb-1">{card.label}</div>
            <div className="text-2xl font-bold text-white">{card.value}</div>
          </div>
        ))}
      </div>

      {/* Avg Latency Chart */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
        <h3 className="text-sm font-medium text-neutral-300 mb-4">Avg Latency (24h)</h3>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={hourlyData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis dataKey="hour" stroke="#666" fontSize={12} />
            <YAxis stroke="#666" fontSize={12} />
            <Tooltip
              contentStyle={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: 8 }}
              labelStyle={{ color: '#ccc' }}
            />
            <Line
              type="monotone"
              dataKey="avgLatency"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Requests Per Hour Chart */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4">
        <h3 className="text-sm font-medium text-neutral-300 mb-4">Requests per Hour (24h)</h3>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={hourlyData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" />
            <XAxis dataKey="hour" stroke="#666" fontSize={12} />
            <YAxis stroke="#666" fontSize={12} />
            <Tooltip
              contentStyle={{
                background: '#1a1a1a',
                border: '1px solid #333',
                borderRadius: 8,
              }}
              labelStyle={{ color: '#ccc' }}
            />
            <Bar dataKey="total" stackId="a" fill="#22c55e">
              {hourlyData.map((entry, i) => (
                <Cell key={i} fill={entry.errors > 0 ? '#ef4444' : '#22c55e'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
