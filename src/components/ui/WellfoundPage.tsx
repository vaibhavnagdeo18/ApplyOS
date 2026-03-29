import React from 'react';
import { Bookmark, Search } from 'lucide-react';

interface WellfoundPageProps {
  searchQuery: string;
  highlightedJobIndex: number | null;
}

const JOBS = [
  { title: "AI Engineer Intern", company: "Anthropic", type: "Remote", salary: "₹20K/month", posted: "2 days ago", color: "#E8520A", initial: "A" },
  { title: "GenAI Developer Intern", company: "Notion Labs", type: "Hybrid", salary: "₹18K/month", posted: "2 days ago", color: "#1A1814", initial: "N" },
  { title: "LLM Research Intern", company: "Cohere", type: "Remote", salary: "₹25K/month", posted: "2 days ago", color: "#0EA5E9", initial: "C" },
  { title: "ML Platform Intern", company: "Scale AI", type: "Remote", salary: "₹22K/month", posted: "2 days ago", color: "#7C3AED", initial: "S" },
  { title: "Full Stack AI Intern", company: "Vercel", type: "Remote", salary: "₹20K/month", posted: "2 days ago", color: "#000000", initial: "V" },
  { title: "Python Developer Intern", company: "Hugging Face", type: "Remote", salary: "₹18K/month", posted: "2 days ago", color: "#FFD21E", initial: "H", textBlack: true },
];

export function WellfoundPage({ searchQuery, highlightedJobIndex }: WellfoundPageProps) {
  return (
    <div className="min-h-full font-body text-ink flex flex-col bg-white overflow-hidden">
      {/* Top navigation bar */}
      <div className="bg-white border-b border-gray-200 h-[56px] px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center">
          <span className="font-bold text-black text-xl">Wellfound</span>
          
          <div className="relative hidden md:block w-64 ml-8">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
            <input 
              type="text" 
              value={searchQuery}
              readOnly
              placeholder="Search jobs..."
              className="w-full bg-gray-100 rounded-md py-1.5 pl-9 pr-4 text-sm outline-none border border-transparent"
            />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button className="text-sm font-medium text-gray-700 hover:text-black">Sign In</button>
          <button className="text-sm font-medium bg-black text-white px-4 py-1.5 rounded-md hover:bg-gray-800 transition-colors">Sign Up</button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="bg-[#f9fafb] border-b border-gray-200 py-[12px] px-[24px] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-sm px-3 py-1 rounded-full border border-blue-200 bg-blue-50 text-blue-700 font-medium">Remote</span>
          <span className="text-sm px-3 py-1 rounded-full border border-gray-200 bg-white text-gray-600">Full-time</span>
          <span className="text-sm px-3 py-1 rounded-full border border-blue-200 bg-blue-50 text-blue-700 font-medium">Internship</span>
          <span className="text-sm px-3 py-1 rounded-full border border-gray-200 bg-white text-gray-600">Last 7 days</span>
        </div>
        <div className="text-gray-500 text-sm">
          24 results
        </div>
      </div>

      {/* Job Listings Area */}
      <div className="p-[16px] px-[24px] flex-1 bg-white overflow-y-auto">
        <div className="max-w-3xl flex flex-col gap-3">
          {JOBS.map((job, idx) => {
            const isHighlighted = idx === highlightedJobIndex;
            return (
              <div 
                key={idx} 
                className={`
                  relative border rounded-lg p-4 bg-white transition-all cursor-pointer mb-3 max-w-2xl
                  ${isHighlighted ? 'border-accent bg-accent/5 shadow-md scale-[1.01] z-10' : 'border-gray-200 hover:shadow-md'}
                `}
              >
                {isHighlighted && (
                  <div className="absolute top-2 right-2 font-mono text-xs text-accent bg-accent/10 px-2 py-0.5 rounded-full">
                    Agent viewing
                  </div>
                )}
                
                <div className="flex items-start gap-4">
                  {/* Logo */}
                  <div 
                    className="w-10 h-10 rounded-lg flex items-center justify-center font-bold text-lg shrink-0 mt-0.5"
                    style={{ backgroundColor: job.color, color: job.textBlack ? '#000' : '#fff' }}
                  >
                    {job.initial}
                  </div>
                  
                  {/* Content */}
                  <div className="flex-1 min-w-0 pr-16 text-left">
                    <h3 className="font-semibold text-gray-900 text-base leading-tight mb-1">{job.title}</h3>
                    <div className="text-gray-600 text-sm mb-1">{job.company}</div>
                    
                    <div className="flex items-center flex-wrap gap-1.5 text-xs text-gray-500 mb-2">
                      <span className="bg-gray-100/80 px-2 flex items-center h-[22px] rounded">{job.type}</span>
                      <span className="text-gray-300">·</span>
                      <span className="bg-gray-100/80 px-2 flex items-center h-[22px] rounded">Internship</span>
                      <span className="text-gray-300">·</span>
                      <span className="text-gray-600">{job.salary}</span>
                    </div>
                    
                    <div className="text-gray-400 text-xs">{job.posted}</div>
                  </div>
                  
                  {/* Actions */}
                  <div className={`flex items-center gap-2 ${isHighlighted ? 'mt-4' : ''}`}>
                    <button className="rounded-full border border-gray-300 text-sm text-gray-700 px-4 py-1.5 hover:bg-gray-50 transition-colors">
                      Apply
                    </button>
                    <button className="text-gray-400 hover:text-gray-600 p-1.5 hidden sm:block">
                      <Bookmark size={16} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
