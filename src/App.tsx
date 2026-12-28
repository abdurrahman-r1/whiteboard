import { lazy, Suspense, useState } from 'react';

const OpenReelShell = lazy(() =>
  import('./ui/OpenReelShell').then((module) => ({ default: module.OpenReelShell }))
);
const Canvas = lazy(() =>
  import('./components/Canvas').then((module) => ({ default: module.Canvas }))
);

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

  return (
    <Suspense fallback={<div className="w-screen h-screen bg-[#111317]" />}>
      <OpenReelShell onSwitchToWhiteboard={() => setMode('whiteboard')} />
    </Suspense>
  );
}

export default App;
