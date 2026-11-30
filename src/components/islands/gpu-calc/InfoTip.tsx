import React, { useEffect, useId, useRef, useState } from 'react';
import type { HelpEntry } from '../../../lib/gpu-calc/types.ts';

interface InfoTipProps {
  entry: HelpEntry;
}

export default function InfoTip({ entry }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const tooltipId = useId();

  const clearTimer = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setAlignRight(rect.left > window.innerWidth * 0.55);
  }, [open]);

  const handlePointerEnter = () => {
    clearTimer();
    hoverTimerRef.current = window.setTimeout(() => setOpen(true), 150);
  };

  const handlePointerLeave = () => {
    clearTimer();
    hoverTimerRef.current = window.setTimeout(() => setOpen(false), 120);
  };

  return (
    <span
      ref={containerRef}
      className="relative inline-flex items-center"
      onMouseEnter={handlePointerEnter}
      onMouseLeave={handlePointerLeave}
    >
      <button
        type="button"
        aria-label={`About ${entry.title}`}
        aria-expanded={open}
        aria-describedby={tooltipId}
        onClick={() => setOpen((prev) => !prev)}
        onFocus={() => {
          clearTimer();
          setOpen(true);
        }}
        onBlur={(e) => {
          if (!containerRef.current?.contains(e.relatedTarget as Node)) {
            setOpen(false);
          }
        }}
        className="inline-flex items-center justify-center w-6 h-6 rounded border border-[#78716C]/50 text-[#A8A29E] hover:text-[#F5F5F4] hover:border-[#E07A5F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F] transition-colors text-xs font-mono"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.25" />
          <path d="M8 7.2v4.1M8 4.8h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>

      <div
        id={tooltipId}
        role="tooltip"
        aria-hidden={!open}
        className={`absolute z-40 top-full mt-2 w-72 sm:w-80 p-3.5 rounded-lg border border-[#78716C]/60 bg-[#1E1E1E] text-[#F5F5F4] shadow-xl text-left text-xs leading-relaxed ${
          alignRight ? 'right-0' : 'left-0'
        } ${open ? 'block' : 'sr-only pointer-events-none'}`}
      >
        <div className="font-semibold text-[#E07A5F] mb-1">{entry.title}</div>
        <p className="text-[#F5F5F4] mb-2">{entry.what}</p>
        <p className="text-[#A8A29E] mb-1.5">
          <span className="font-medium text-[#F5F5F4]">Impact: </span>
          {entry.effect}
        </p>
        <p className="text-[#A8A29E] mb-2">
          <span className="font-medium text-[#F5F5F4]">Typical: </span>
          {entry.typical}
        </p>
        <a
          href={entry.formulaRef}
          onClick={() => setOpen(false)}
          className="inline-block text-[#E07A5F] underline hover:text-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F] rounded"
        >
          Jump to formula
        </a>
      </div>
    </span>
  );
}
