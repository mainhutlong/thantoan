import React, { useCallback, useEffect, useRef, useState } from 'react';

interface UseResizableColumnsOptions {
  defaultWidths: Record<string, number>;
  minWidth?: number;
  storageKey?: string;
}

/**
 * Hook hỗ trợ kéo thả mở rộng / thu gọn độ rộng từng cột bảng (click đúp vạch chia để đặt lại mặc định).
 */
export function useResizableColumns({
  defaultWidths,
  minWidth = 56,
  storageKey,
}: UseResizableColumnsOptions) {
  const [colWidths, setColWidths] = useState<Record<string, number>>(() => {
    if (storageKey && typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return { ...defaultWidths, ...parsed };
          }
        }
      } catch {
        // Bỏ qua lỗi đọc localStorage
      }
    }
    return { ...defaultWidths };
  });

  const [activeColKey, setActiveColKey] = useState<string | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (storageKey && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(colWidths));
      } catch {
        // Bỏ qua lỗi ghi localStorage
      }
    }
  }, [colWidths, storageKey]);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const startResize = useCallback(
    (colKey: string, e: React.MouseEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();

      const th = e.currentTarget.closest('th');
      if (!th) return;

      const startX = e.clientX;
      const startWidth = Math.round(th.getBoundingClientRect().width) || colWidths[colKey] || 120;

      // Đồng bộ toàn bộ độ rộng hiện tại của các cột đang hiển thị để khi kéo 1 cột không làm xô lệch các cột khác
      const tr = th.parentElement;
      if (tr) {
        const snapshot: Record<string, number> = {};
        tr.querySelectorAll<HTMLElement>('th[data-col-key]').forEach((el) => {
          const key = el.getAttribute('data-col-key');
          if (key) {
            snapshot[key] = Math.max(minWidth, Math.round(el.getBoundingClientRect().width));
          }
        });
        if (Object.keys(snapshot).length > 0) {
          setColWidths((prev) => ({ ...prev, ...snapshot }));
        }
      }

      setActiveColKey(colKey);
      const prevCursor = document.body.style.cursor;
      const prevSelect = document.body.style.userSelect;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const nextWidth = Math.max(minWidth, Math.round(startWidth + (moveEvent.clientX - startX)));
        setColWidths((prev) => ({ ...prev, [colKey]: nextWidth }));
      };

      const cleanup = () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', cleanup);
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevSelect;
        setActiveColKey(null);
        cleanupRef.current = null;
      };

      cleanupRef.current?.();
      cleanupRef.current = cleanup;
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', cleanup);
    },
    [colWidths, minWidth]
  );

  const resetColumnWidth = useCallback(
    (colKey: string, e?: React.MouseEvent) => {
      e?.stopPropagation();
      e?.preventDefault();
      const def = defaultWidths[colKey];
      if (def) {
        setColWidths((prev) => ({ ...prev, [colKey]: def }));
      }
    },
    [defaultWidths]
  );

  const getColStyle = useCallback(
    (colKey: string): React.CSSProperties => {
      const w = colWidths[colKey] ?? defaultWidths[colKey];
      if (!w) return {};
      return { width: `${w}px`, minWidth: `${w}px`, maxWidth: `${w}px` };
    },
    [colWidths, defaultWidths]
  );

  const getTotalWidth = useCallback(
    (visibleKeys: string[]): number => {
      return visibleKeys.reduce((sum, key) => sum + (colWidths[key] ?? defaultWidths[key] ?? 120), 0);
    },
    [colWidths, defaultWidths]
  );

  const renderResizeHandle = useCallback(
    (colKey: string) => {
      const isActive = activeColKey === colKey;
      return (
        <span
          role="separator"
          aria-orientation="vertical"
          onMouseDown={(e) => startResize(colKey, e)}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => resetColumnWidth(colKey, e)}
          title="Kéo trái/phải để chỉnh độ rộng cột (Click đúp để đặt lại)"
          className="absolute top-0 right-0 h-full w-2.5 -mr-1 cursor-col-resize select-none z-20 flex items-center justify-center group/resizer"
        >
          <span
            className={`w-[2px] h-full transition-colors ${
              isActive
                ? 'bg-[#1a73e8]'
                : 'bg-transparent group-hover/resizer:bg-[#1a73e8]/70'
            }`}
          />
        </span>
      );
    },
    [activeColKey, resetColumnWidth, startResize]
  );

  return {
    colWidths,
    activeColKey,
    getColStyle,
    getTotalWidth,
    renderResizeHandle,
    resetColumnWidth,
  };
}
