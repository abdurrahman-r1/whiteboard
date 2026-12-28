import { lazy, Suspense, useState } from 'react';
import { GlobalContextMenu } from './components/GlobalContextMenu';
import { CommandPalette } from './components/CommandPalette';

const OpenReelShell = lazy(() =>
  import('./ui/OpenReelShell').then((module) => ({ default: module.OpenReelShell }))
);
const Canvas = lazy(() =>
  import('./components/Canvas').then((module) => ({ default: module.Canvas }))
);

export function App() {
  const [mode, setMode] = useState<'studio' | 'whiteboard'>('whiteboard');

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      <GlobalContextMenu mode={mode} onSwitchMode={setMode} />
      <CommandPalette mode={mode} onSwitchMode={setMode} />
      {mode === 'whiteboard' ? (
        <Suspense fallback={<div className="w-screen h-screen bg-[#111317]" />}>
          <Canvas onSwitchToStudio={() => setMode('studio')} />
        </Suspense>
      ) : (
        <Suspense fallback={<div className="w-screen h-screen bg-[#111317]" />}>
          <OpenReelShell onSwitchToWhiteboard={() => setMode('whiteboard')} />
        </Suspense>
      )}
    </div>
  );
}

export default App;
