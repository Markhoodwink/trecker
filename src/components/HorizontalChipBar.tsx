import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface HorizontalChipBarProps {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  role?: string;
  ariaLabel?: string;
}

const DRAG_THRESHOLD_PX = 6;
const SCROLL_STEP_PX = 180;

export function HorizontalChipBar({
  children,
  className = '',
  contentClassName = 'gap-1.5',
  role,
  ariaLabel,
}: HorizontalChipBarProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const suppressClickRef = useRef(false);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const updateScrollEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    if (maxScrollLeft <= 2) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft < maxScrollLeft - 2);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateScrollEdges();

    const handleScroll = () => updateScrollEdges();
    el.addEventListener('scroll', handleScroll, { passive: true });

    const handleWheel = (event: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 1) return;
      if (event.deltaY === 0 || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;

      const atStart = el.scrollLeft <= 1;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
      const scrollingRight = event.deltaY > 0;
      const scrollingLeft = event.deltaY < 0;

      if ((scrollingRight && !atEnd) || (scrollingLeft && !atStart)) {
        event.preventDefault();
        el.scrollLeft += event.deltaY;
        updateScrollEdges();
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => updateScrollEdges());
      resizeObserver.observe(el);
    }

    window.addEventListener('resize', updateScrollEdges);

    return () => {
      el.removeEventListener('scroll', handleScroll);
      el.removeEventListener('wheel', handleWheel);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateScrollEdges);
    };
  }, [updateScrollEdges]);

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      const drag = dragStateRef.current;
      const el = scrollRef.current;
      if (!drag.active || !el) return;

      const dx = event.clientX - drag.startX;
      if (!drag.moved && Math.abs(dx) > DRAG_THRESHOLD_PX) {
        drag.moved = true;
        setIsDragging(true);
      }

      if (drag.moved) {
        el.scrollLeft = drag.startScrollLeft - dx;
        updateScrollEdges();
      }
    };

    const handleMouseUp = () => {
      const drag = dragStateRef.current;
      if (!drag.active) return;
      if (drag.moved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
      drag.active = false;
      drag.moved = false;
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [updateScrollEdges]);

  const handleMouseDown = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const el = scrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 1) return;

    dragStateRef.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const scrollByStep = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    if (typeof el.scrollBy === 'function') {
      el.scrollBy({ left: direction * SCROLL_STEP_PX, behavior: 'smooth' });
    } else {
      el.scrollLeft += direction * SCROLL_STEP_PX;
    }
    updateScrollEdges();
  };

  return (
    <div className={`relative min-w-0 max-w-full ${className}`}>
      <div
        ref={scrollRef}
        role={role}
        aria-label={ariaLabel}
        onMouseDown={handleMouseDown}
        onClickCapture={handleClickCapture}
        style={{ touchAction: 'pan-x pan-y' }}
        className={`no-scrollbar flex overflow-x-auto pb-1 ${contentClassName} ${
          isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
        }`}
      >
        {children}
      </div>

      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByStep(-1)}
          aria-label="Прокрутить влево"
          className="absolute left-0 top-[calc(50%-2px)] z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#2E2E38] bg-[#1B1B22] text-[#D4D4D8] shadow-md transition-colors hover:bg-[#23232C] hover:text-[#F4F4F5] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EF4444]"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      )}

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByStep(1)}
          aria-label="Прокрутить вправо"
          className="absolute right-0 top-[calc(50%-2px)] z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#2E2E38] bg-[#1B1B22] text-[#D4D4D8] shadow-md transition-colors hover:bg-[#23232C] hover:text-[#F4F4F5] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EF4444]"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
