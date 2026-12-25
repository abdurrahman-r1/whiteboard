import { Canvas } from './components/Canvas';
import { Toolbar } from './components/Toolbar';

export function App() {
  return (
    <main className="relative w-screen h-screen overflow-hidden select-none">
      <div className="fixed top-5 left-5 z-10 px-3.5 py-1.5 bg-[#fcfbf9]/90 backdrop-blur border border-[#e2dfd7] rounded-xl text-sm font-medium text-[#1f1e1d]">
        Canvas Workspace <span className="text-xs text-[#8c8982] ml-2">Shift + Drag to Pan</span>
      </div>
      <Canvas />
      <Toolbar />
    </main>
  );
}

export default App;
