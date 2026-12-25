import { create } from 'zustand';

export type Tool = 'select' | 'pen' | 'rect' | 'text' | 'eraser';

export interface BoardElement {
  id: string;
  type: 'pen' | 'rect' | 'text';
  x: number;
  y: number;
  width?: number;
  height?: number;
  points?: number[][];
  text?: string;
  color: string;
}

interface BoardState {
  tool: Tool;
  color: string;
  elements: BoardElement[];
  camera: { x: number; y: number; zoom: number };
  setTool: (tool: Tool) => void;
  setColor: (color: string) => void;
  addElement: (el: BoardElement) => void;
  updateLastElement: (updater: (el: BoardElement) => BoardElement) => void;
  setCamera: (camera: { x: number; y: number; zoom: number }) => void;
  clearBoard: () => void;
}

export const useBoardStore = create<BoardState>((set) => ({
  tool: 'pen',
  color: '#1f1e1d',
  elements: [],
  camera: { x: 0, y: 0, zoom: 1 },
  setTool: (tool) => set({ tool }),
  setColor: (color) => set({ color }),
  addElement: (el) => set((state) => ({ elements: [...state.elements, el] })),
  updateLastElement: (updater) =>
    set((state) => {
      const updated = [...state.elements];
      if (updated.length > 0) {
        updated[updated.length - 1] = updater(updated[updated.length - 1]);
      }
      return { elements: updated };
    }),
  setCamera: (camera) => set({ camera }),
  clearBoard: () => set({ elements: [] }),
}));
