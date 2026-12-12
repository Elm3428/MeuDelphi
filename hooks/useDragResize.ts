'use client';

import { useCallback, useEffect, useState } from 'react';
import type { VclComponent } from '@/lib/delphi/types';

interface DragState {
  id: string;
  mode: 'move' | 'resize';
  startX: number;
  startY: number;
  origLeft: number;
  origTop: number;
  origWidth: number;
  origHeight: number;
}

export function useDragResize(
  isRunning: boolean,
  onUpdateComponent: (id: string, patch: Partial<VclComponent>) => void
) {
  const [dragState, setDragState] = useState<DragState | null>(null);

  useEffect(() => {
    if (!dragState || isRunning) return;
    const handleMove = (e: MouseEvent) => {
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const snap = (v: number) => Math.round(v / 8) * 8;
      if (dragState.mode === 'move') {
        onUpdateComponent(dragState.id, {
          left: Math.max(0, snap(dragState.origLeft + dx)),
          top: Math.max(0, snap(dragState.origTop + dy)),
        });
      } else {
        onUpdateComponent(dragState.id, {
          width: Math.max(24, snap(dragState.origWidth + dx)),
          height: Math.max(20, snap(dragState.origHeight + dy)),
        });
      }
    };
    const handleUp = () => setDragState(null);
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [dragState, isRunning, onUpdateComponent]);

  const startMove = useCallback((comp: VclComponent, clientX: number, clientY: number) => {
    setDragState({
      id: comp.id,
      mode: 'move',
      startX: clientX,
      startY: clientY,
      origLeft: comp.left,
      origTop: comp.top,
      origWidth: comp.width,
      origHeight: comp.height,
    });
  }, []);

  const startResize = useCallback((comp: VclComponent, clientX: number, clientY: number) => {
    setDragState({
      id: comp.id,
      mode: 'resize',
      startX: clientX,
      startY: clientY,
      origLeft: comp.left,
      origTop: comp.top,
      origWidth: comp.width,
      origHeight: comp.height,
    });
  }, []);

  return { startMove, startResize };
}
