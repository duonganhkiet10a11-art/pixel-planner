import { useCallback, useEffect, useRef, useState } from 'react';
import type { Task } from '../types/models';
import { formatMinutes, parseTaskDurationMinutes, toShiftRelativeMinutes } from '../utils/timeScheduleUtils';

export interface ActiveDragState {
  mode: 'move' | 'resize';
  task: Task;
  originOffsetMin: number;
  targetOffsetMin: number;
  targetHourSlotOffset: number;
  durationMin: number;
  pointerX: number;
  pointerY: number;
}

interface UseTimelineDragDropOptions {
  workStartHour: string;
  workEndHour: string;
  defaultDurationMin: number;
  onCommitReschedule: (task: Task, nextDueTime: string, nextDurationMin: number) => void;
}

const TOUCH_HOLD_MS = 180;
const MOVE_THRESHOLD_PX = 8;
const TOUCH_SCROLL_CANCEL_PX = 8;

function resolveHoveredSlotOffset(clientY: number): { slotOffset: number; quarterMin: number } | null {
  const slots = Array.from(document.querySelectorAll<HTMLElement>('[data-slot-offset]'));
  if (slots.length === 0) return null;

  for (const el of slots) {
    const rect = el.getBoundingClientRect();
    if (clientY >= rect.top && clientY <= rect.bottom) {
      const slotOffset = Number(el.dataset.slotOffset);
      if (Number.isNaN(slotOffset)) continue;
      const ratio = Math.max(0, Math.min(0.99, (clientY - rect.top) / Math.max(1, rect.height)));
      const quarterMin = Math.floor(ratio * 4) * 15;
      return { slotOffset, quarterMin };
    }
  }

  // Clamp above top or below bottom slot when dragging near viewport edges
  const firstRect = slots[0].getBoundingClientRect();
  if (clientY < firstRect.top) {
    const firstOffset = Number(slots[0].dataset.slotOffset);
    return Number.isNaN(firstOffset) ? null : { slotOffset: firstOffset, quarterMin: 0 };
  }
  const last = slots[slots.length - 1];
  const lastOffset = Number(last.dataset.slotOffset);
  return Number.isNaN(lastOffset) ? null : { slotOffset: lastOffset, quarterMin: 45 };
}

export function useTimelineDragDrop({
  workStartHour,
  workEndHour,
  defaultDurationMin,
  onCommitReschedule,
}: UseTimelineDragDropOptions) {
  const [dragState, setDragState] = useState<ActiveDragState | null>(null);
  const dragStateRef = useRef<ActiveDragState | null>(null);
  const suppressClickUntilRef = useRef(0);
  const pendingRef = useRef<{
    mode: 'move' | 'resize';
    task: Task;
    startX: number;
    startY: number;
    originOffsetMin: number;
    originDurationMin: number;
    isTouch: boolean;
    fromHandle: boolean;
    holdTimer: number | null;
    activated: boolean;
  } | null>(null);

  const updateDrag = useCallback((next: ActiveDragState | null) => {
    dragStateRef.current = next;
    setDragState(next);
  }, []);

  const cancelPending = useCallback(() => {
    if (pendingRef.current?.holdTimer) {
      window.clearTimeout(pendingRef.current.holdTimer);
    }
    pendingRef.current = null;
    updateDrag(null);
  }, [updateDrag]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const p = pendingRef.current;
      if (!p) return;

      const dx = e.clientX - p.startX;
      const dy = e.clientY - p.startY;
      const dist = Math.hypot(dx, dy);

      if (!p.activated) {
        if (p.isTouch && !p.fromHandle) {
          // Cancel long-press if user starts scrolling vertically before 180ms
          if (dist > TOUCH_SCROLL_CANCEL_PX) {
            cancelPending();
          }
          return;
        }
        const threshold = p.fromHandle ? 6 : MOVE_THRESHOLD_PX;
        if (dist < threshold) return;
        p.activated = true;
      }

      if (e.cancelable) e.preventDefault();

      if (p.mode === 'resize') {
        const deltaSteps = Math.round(dy / 12);
        const nextDur = Math.max(15, Math.min(360, p.originDurationMin + deltaSteps * 15));
        updateDrag({
          mode: 'resize',
          task: p.task,
          originOffsetMin: p.originOffsetMin,
          targetOffsetMin: p.originOffsetMin,
          targetHourSlotOffset: Math.floor(p.originOffsetMin / 60) * 60,
          durationMin: nextDur,
          pointerX: e.clientX,
          pointerY: e.clientY,
        });
        return;
      }

      const hovered = resolveHoveredSlotOffset(e.clientY);
      const nextOffset = hovered ? hovered.slotOffset + hovered.quarterMin : p.originOffsetMin;
      const nextSlot = hovered ? hovered.slotOffset : Math.floor(p.originOffsetMin / 60) * 60;

      updateDrag({
        mode: 'move',
        task: p.task,
        originOffsetMin: p.originOffsetMin,
        targetOffsetMin: nextOffset,
        targetHourSlotOffset: nextSlot,
        durationMin: p.originDurationMin,
        pointerX: e.clientX,
        pointerY: e.clientY,
      });
    };

    const handlePointerUp = () => {
      const p = pendingRef.current;
      const active = dragStateRef.current;
      if (p?.holdTimer) window.clearTimeout(p.holdTimer);
      pendingRef.current = null;
      updateDrag(null);

      if (!p || !p.activated || !active) return;

      suppressClickUntilRef.current = Date.now() + 180;
      const timeChanged = active.targetOffsetMin !== active.originOffsetMin;
      const durChanged = active.durationMin !== p.originDurationMin;
      if (timeChanged || durChanged) {
        const nextDueTime = formatMinutes(active.targetOffsetMin);
        onCommitReschedule(active.task, nextDueTime, active.durationMin);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', cancelPending);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', cancelPending);
    };
  }, [cancelPending, onCommitReschedule, updateDrag]);

  const startTaskPointerDown = useCallback(
    (e: React.PointerEvent, task: Task, mode: 'move' | 'resize' = 'move', fromHandle = false) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const targetEl = e.target as HTMLElement | null;
      if (!fromHandle && mode === 'move' && targetEl?.closest('button, a, input, [role="checkbox"], [data-no-drag="true"]')) {
        return;
      }

      const originOffsetMin =
        toShiftRelativeMinutes(task.dueTime, workStartHour, workEndHour) ?? 9 * 60;
      const originDurationMin = parseTaskDurationMinutes(task, defaultDurationMin);
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';

      if (pendingRef.current?.holdTimer) {
        window.clearTimeout(pendingRef.current.holdTimer);
      }

      const holdTimer =
        isTouch && !fromHandle
          ? window.setTimeout(() => {
              if (!pendingRef.current) return;
              pendingRef.current.activated = true;
              updateDrag({
                mode,
                task,
                originOffsetMin,
                targetOffsetMin: originOffsetMin,
                targetHourSlotOffset: Math.floor(originOffsetMin / 60) * 60,
                durationMin: originDurationMin,
                pointerX: e.clientX,
                pointerY: e.clientY,
              });
            }, TOUCH_HOLD_MS)
          : null;

      pendingRef.current = {
        mode,
        task,
        startX: e.clientX,
        startY: e.clientY,
        originOffsetMin,
        originDurationMin,
        isTouch,
        fromHandle,
        holdTimer,
        activated: false,
      };
    },
    [defaultDurationMin, updateDrag, workEndHour, workStartHour]
  );

  const shouldSuppressClick = useCallback(() => Date.now() < suppressClickUntilRef.current, []);

  return {
    dragState,
    startTaskPointerDown,
    shouldSuppressClick,
  };
}
