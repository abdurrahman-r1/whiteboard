import { useState } from 'react';
import { OpenReelShell } from './ui/OpenReelShell';
import { Canvas } from './components/Canvas';

export function App() {
  const [mode, setMode] = useState<'studio' | 'whiteboard'>('studio');

  if (mode === 'whiteboard') {
    return (
      <div className="relative w-screen h-screen overflow-hidden">
        <Canvas />
        <button
          onClick={() => setMode('studio')}
          className="fixed top-3 right-3 z-50 px-3 py-1.5 rounded-md bg-[#17191f] text-stone-100 border border-[#2f3441] text-xs font-medium shadow-lg hover:bg-[#222630]"
        >
          OpenReel Video Studio
        </button>
      </div>
    );
  }

  return <OpenReelShell onSwitchToWhiteboard={() => setMode('whiteboard')} />;
}

export default App;
