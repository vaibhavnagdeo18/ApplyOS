import React from 'react';
import { ChevronLeft, ChevronRight, RotateCw, Lock, MoreHorizontal } from 'lucide-react';

interface BrowserWindowProps {
  currentUrl: string;
  isLoading: boolean;
  pageTitle: string;
  children: React.ReactNode;
}

export function BrowserWindow({ 
  currentUrl, 
  isLoading, 
  pageTitle,
  children 
}: BrowserWindowProps) {
  return (
    <div className="flex flex-col h-full w-full bg-white rounded-xl overflow-hidden shadow-2xl border border-bg/10">
      {/* BROWSER CHROME BAR */}
      <div className="bg-steel h-[44px] flex items-center px-4 shrink-0 gap-4">
        {/* Left side — window controls */}
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#FF5F57]"></div>
          <div className="w-3 h-3 rounded-full bg-[#FFBD2E]"></div>
          <div className="w-3 h-3 rounded-full bg-[#28C840]"></div>
        </div>

        {/* Center — navigation buttons + URL bar */}
        <div className="flex-1 flex items-center justify-center gap-4">
          <div className="flex items-center gap-3 text-bg/40">
            <ChevronLeft size={16} />
            <ChevronRight size={16} />
            <RotateCw size={14} className="ml-1" />
          </div>

          <div className="flex-1 max-w-2xl bg-steelLight rounded-full px-4 h-8 flex items-center gap-2">
            <Lock size={12} className="text-green-400 shrink-0" />
            <span className="font-mono text-xs text-bg/70 flex-1 truncate text-center">
              {currentUrl}
            </span>
            <div className="w-4 flex items-center justify-center shrink-0">
              {isLoading && (
                <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
              )}
            </div>
          </div>
        </div>

        {/* Right side */}
        <div className="flex items-center justify-end w-[68px]">
          <MoreHorizontal size={16} className="text-bg/30" />
        </div>
      </div>

      {/* LOADING BAR */}
      <div className={`w-full shrink-0 h-[2px] ${isLoading ? 'bg-accent animate-pulse' : 'bg-transparent'}`}></div>

      {/* CONTENT AREA */}
      <div className="flex-1 bg-white overflow-y-auto relative">
        {children}
      </div>
    </div>
  );
}
