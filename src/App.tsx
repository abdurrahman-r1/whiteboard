import { lazy, Suspense, useState } from 'react';
import { OpenReelShell } from './ui/OpenReelShell';

const Canvas = lazy(() => import('./components/Canvas').then((module) => ({ default: module.Canvas })));

export function App() {
  const [mode, setMode] = useState<'studio' | 'whiteboard'>('studio');

  if (mode === 'whiteboard') {
    return (
      <div className="relative w-screen h-screen overflow-hidden">
        <Suspense fallback={<div className="w-screen h-screen bg-[#111317]" />}>
          <Canvas onSwitchToStudio={() => setMode('studio')} />
        </Suspense>
      </div>
    );
  }

  return <OpenReelShell onSwitchToWhiteboard={() => setMode('whiteboard')} />;
}

export default App;
