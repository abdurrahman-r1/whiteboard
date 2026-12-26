import React, { useEffect, useState } from 'react';
import { FolderKanban, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { UI_THEMES, useBoardStore } from '../store/useBoardStore';
import { deleteGalleryBoard, listGalleryBoards, upsertGalleryBoard, type SavedBoard } from '../utils/storage';

export const CanvasGallery: React.FC = () => {
  const s = useBoardStore();
  const th = UI_THEMES[s.paper];
  const [boards, setBoards] = useState<SavedBoard[]>([]);
  const [query, setQuery] = useState('');
  const [titleInput, setTitleInput] = useState(s.boardTitle);

  useEffect(() => {
    if (!s.galleryOpen) return;
    setTitleInput(s.boardTitle);
    void listGalleryBoards().then(setBoards);
  }, [s.galleryOpen, s.boardTitle]);

  if (!s.galleryOpen) return null;

  const captureThumb = () => {
    const src = document.getElementById('board-canvas') as HTMLCanvasElement | null;
    if (!src) return undefined;
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 180;
    c.getContext('2d')?.drawImage(src, 0, 0, 320, 180);
    return c.toDataURL('image/webp', 0.72);
  };

  const saveCurrent = async () => {
    const cleanTitle = titleInput.trim() || 'Untitled Canvas';
    s.set({ boardTitle: cleanTitle });
    const updated = await upsertGalleryBoard({
      id: s.boardId,
      title: cleanTitle,
      thumbnail: captureThumb(),
      layers: s.layers,
      elements: s.elements,
      paper: s.paper,
      camera: s.camera,
    });
    setBoards(updated);
  };

  const createNewBoard = async () => {
    await saveCurrent();
    const newId = crypto.randomUUID();
    const freshTitle = `Canvas ${boards.length + 1}`;
    s.loadProject({ id: newId, title: freshTitle, layers: [{ id: 'l1', name: 'Layer 1', visible: true, opacity: 1 }], elements: [], paper: s.paper });
    s.set({ galleryOpen: false });
  };

  const openBoard = (b: SavedBoard) => {
    s.loadProject({ id: b.id, title: b.title, layers: b.layers, elements: b.elements, paper: b.paper });
    if (b.camera) s.set({ camera: b.camera });
    s.set({ galleryOpen: false });
  };

  const removeBoard = async (id?: string) => {
    if (!id) return;
    setBoards(await deleteGalleryBoard(id));
  };

  const filtered = boards.filter((b) => (b.title || '').toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4">
      <div className={`w-full max-w-4xl max-h-[84vh] ${th.panel} ${th.text} border ${th.border} rounded-3xl shadow-2xl flex flex-col overflow-hidden text-xs`}>
        <div className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b ${th.border}`}>
          <div className="flex items-center gap-2 font-semibold text-sm">
            <FolderKanban size={16} className="text-[#d97757]" />
            <span>Saved Canvases Gallery</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${th.sub} ${th.muted}`}>{boards.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border ${th.border} ${th.card}`}>
              <Search size={13} className={th.muted} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter canvases..." className="bg-transparent outline-none w-36" />
            </div>
            <button onClick={createNewBoard} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#d97757] text-white font-medium hover:opacity-95">
              <Plus size={14} /> New Canvas
            </button>
            <button onClick={() => s.set({ galleryOpen: false })} className={`p-1.5 rounded-xl ${th.muted} hover:opacity-80`}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className={`px-5 py-3 border-b ${th.border} ${th.sub} flex flex-wrap items-center gap-2`}>
          <span className={`font-medium ${th.muted}`}>Current Board:</span>
          <input value={titleInput} onChange={(e) => setTitleInput(e.target.value)} className={`px-2.5 py-1.5 rounded-xl border ${th.border} ${th.card} font-medium outline-none flex-1 min-w-[180px]`} />
          <button onClick={saveCurrent} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2563eb] text-white font-medium hover:opacity-95">
            <Save size={13} /> Save Snapshot to Gallery
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {filtered.length === 0 ? (
            <div className={`col-span-full py-12 text-center ${th.muted}`}>
              No saved canvases yet. Click <strong>Save Snapshot to Gallery</strong> above to store your current board!
            </div>
          ) : (
            filtered.map((b) => (
              <div key={b.id} className={`group rounded-2xl border ${b.id === s.boardId ? 'border-[#d97757] ring-2 ring-[#d97757]/25' : th.border} ${th.card} overflow-hidden flex flex-col transition-all hover:shadow-lg`}>
                <button onClick={() => openBoard(b)} className="relative aspect-video w-full bg-black/5 overflow-hidden text-left">
                  {b.thumbnail ? (
                    <img src={b.thumbnail} alt={b.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" />
                  ) : (
                    <div className={`w-full h-full flex items-center justify-center ${th.muted}`}>Preview</div>
                  )}
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-mono">
                    {b.elements?.length || 0} items
                  </span>
                </button>
                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{b.title || 'Untitled Canvas'}</div>
                    <div className={`text-[10px] ${th.muted}`}>
                      {b.updatedAt ? new Date(b.updatedAt).toLocaleString() : 'Saved'}
                    </div>
                  </div>
                  <button onClick={() => removeBoard(b.id)} title="Delete canvas" className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 shrink-0">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
