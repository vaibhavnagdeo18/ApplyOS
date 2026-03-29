import React, { useState, useEffect } from 'react';
import { Play, CheckCircle2 } from 'lucide-react';
import { BrowserWindow } from '@/components/ui/BrowserWindow';
import { WellfoundPage } from '@/components/ui/WellfoundPage';
import { Navbar } from '@/components/sections/Navbar';

export function AgentSimulation() {
  const [currentUrl, setCurrentUrl] = useState("wellfound.com");
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedJobIndex, setHighlightedJobIndex] = useState<number | null>(null);
  const [simulationStarted, setSimulationStarted] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (!simulationStarted) return;

    // Step 0 - immediately
    setCurrentUrl("wellfound.com");
    setIsLoading(true);

    const t1 = setTimeout(() => {
      setIsLoading(false);
      setCurrentUrl("wellfound.com");
    }, 1000);

    const t2 = setTimeout(() => {
      setIsLoading(true);
      setCurrentUrl("wellfound.com/jobs");
      setSearchQuery("");
    }, 2000);

    const t3 = setTimeout(() => {
      setIsLoading(false);
      setSearchQuery("AI intern");
      setCurrentUrl("wellfound.com/jobs?query=AI+intern&type=internship");
    }, 3200);

    const t4 = setTimeout(() => {
      setHighlightedJobIndex(0);
    }, 4500);

    const t5 = setTimeout(() => {
      setHighlightedJobIndex(1);
    }, 5500);

    const t6 = setTimeout(() => {
      setHighlightedJobIndex(2);
    }, 6500);

    const t7 = setTimeout(() => {
      setHighlightedJobIndex(null);
      setCurrentStep(7);
    }, 7500);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
      clearTimeout(t6);
      clearTimeout(t7);
    };
  }, [simulationStarted]);

  return (
    <div className="min-h-screen bg-steel flex flex-col">
      <Navbar />
      
      <main className="flex-1 pt-20 pb-12 max-w-5xl mx-auto w-full px-6 flex flex-col">
        <div className="mb-8">
          <div className="font-mono text-xs text-accent uppercase tracking-widest mb-2">
            // Live Agent Simulation
          </div>
          <h1 className="font-display font-900 text-4xl uppercase text-bg mb-1">
            WATCH THE AGENT WORK
          </h1>
          <p className="font-body text-sm text-bg/50">
            Simulating ApplyOS browsing Wellfound in real time
          </p>
        </div>

        <div className="h-[520px] rounded-xl overflow-hidden border border-bg/10 shadow-2xl flex flex-col shrink-0">
          <BrowserWindow
            currentUrl={currentUrl}
            isLoading={isLoading}
            pageTitle="Wellfound — Jobs"
          >
            <WellfoundPage 
              searchQuery={searchQuery}
              highlightedJobIndex={highlightedJobIndex}
            />
          </BrowserWindow>
        </div>

        {!simulationStarted ? (
          <div className="mt-8 flex justify-center">
            <button 
              onClick={() => setSimulationStarted(true)}
              className="bg-accent text-white font-display font-700 text-base uppercase tracking-wide px-8 py-4 rounded hover:bg-accent/90 active:scale-95 transition-all flex items-center gap-3"
            >
              <Play size={20} fill="currentColor" />
              START SIMULATION
            </button>
          </div>
        ) : (
          <div className={`mt-4 transition-all duration-500 ${currentStep === 7 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
            <div className="bg-surface rounded-xl p-4 flex items-center gap-3 shadow-lg border border-ink/5">
              <CheckCircle2 className="text-green-600 shrink-0" size={20} />
              <div className="flex-1 font-body text-sm text-ink">
                Step 1 complete — Wellfound browsed, 6 listings found. Ready for scoring.
              </div>
              <div className="font-mono text-xs text-inkMuted shrink-0">
                Next: Fit scoring →
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
