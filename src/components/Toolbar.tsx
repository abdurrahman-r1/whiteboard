import React from 'react';
import { Pencil, Square, Type, Trash2 } from 'lucide-react';
import { useBoardStore, Tool } from '../store/useBoardStore';

const COLORS = ['#1f1e1d', '#d97757', '#2b6cb0', '#2f855a'];

export const Toolbar: React.FC = () => {
  const { tool, color, setTool, setColor, clearBoard } = useBoardStore();
  const tools: { id: Tool; icon: React.ReactNode; label: string }[] = [
    { id: 'pen', icon: <Pencil size={18} />, label: 'Pen' },
    { id: 'rect', icon: <Square size={18} />, label: 'Box' },
    { id: 'text', icon: <Type size={18} />, label: 'Text' },
  ];

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 bg-[#fcfbf9] border border-[#e2dfd7] rounded-2xl shadow-sm">
      {tools.map((t) => (
        <button
          key={t.id}
          onClick={() => setTool(t.id)}
          title={t.label}
          className={`p-2.5 rounded-xl transition-colors ${tool === t.id ? 'bg-[#d97757] text-white' : 'text-[#5c5a55] hover:bg-[#f0eee6]'}`}
        >
          {t.icon}
        </button>
      ))}
      <div className="w-px h-6 bg-[#e2dfd7] mx-1" />
      {COLORS.map((c) => (
        <button
          key={c}
          onClick={() => setColor(c)}
          style={{ backgroundColor: c }}
          className={`w-6 h-6 rounded-full transition-transform ${color === c ? 'scale-125 ring-2 ring-offset-2 ring-[#d97757]' : ''}`}
        />
      ))}
      <div className="w-px h-6 bg-[#e2dfd7] mx-1" />
      <button onClick={clearBoard} title="Clear" className="p-2.5 text-[#5c5a55] hover:text-red-600 hover:bg-[#f0eee6] rounded-xl">
        <Trash2 size={18} />
      </button>
    </div>
  );
};
