'use client';

import React, { useState } from 'react';
import { Flame, Waves, FlaskConical, Cpu, Sparkles } from 'lucide-react';
import { WildfireAiModule } from './WildfireAiModule';
import { FloodAiModule } from './FloodAiModule';
import { AiResearchLabModule } from './AiResearchLabModule';

type ResearchModuleId = 'WILDFIRE' | 'FLOOD' | 'LAB';

export const EasupResearchSuite: React.FC = () => {
  const [activeModule, setActiveModule] = useState<ResearchModuleId>('WILDFIRE');

  return (
    <section
      id="easup-research-ai-system"
      className="mt-4 rounded-2xl bg-[#040B16] border border-cyan-500/35 shadow-2xl overflow-hidden text-slate-100"
    >
      {/* Top Futuristic Header */}
      <div className="px-4 py-3.5 bg-gradient-to-r from-[#040B16] via-[#081A36] to-[#041428] border-b border-cyan-500/25 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 via-blue-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-cyan-500/25">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-black tracking-wide text-white uppercase">
                EASUP RESEARCH – ADVANCED AI INTELLIGENCE SYSTEM
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-400/40 inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> KHKT Scientific AI
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Nền tảng trí tuệ nhân tạo môi trường: Dự báo Cháy rừng • Dự báo Ngập lụt • Phòng thí nghiệm AI 3D
            </p>
          </div>
        </div>

        {/* 3 Module Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveModule('WILDFIRE')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
              activeModule === 'WILDFIRE'
                ? 'bg-gradient-to-r from-orange-500 to-rose-600 text-white border-orange-300 shadow-lg shadow-orange-500/25'
                : 'bg-[#081326] text-slate-300 border-slate-700 hover:border-cyan-500/50'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>01 · WILDFIRE AI</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule('FLOOD')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
              activeModule === 'FLOOD'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 border-cyan-300 shadow-lg shadow-cyan-500/25'
                : 'bg-[#081326] text-slate-300 border-slate-700 hover:border-cyan-500/50'
            }`}
          >
            <Waves className="w-3.5 h-3.5" />
            <span>02 · FLOOD AI</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule('LAB')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
              activeModule === 'LAB'
                ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 border-emerald-300 shadow-lg shadow-emerald-500/25'
                : 'bg-[#081326] text-slate-300 border-slate-700 hover:border-cyan-500/50'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>03 · AI RESEARCH LAB</span>
          </button>
        </div>
      </div>

      {/* Module Viewport */}
      <div className="p-3.5 sm:p-4 bg-[#040B16]">
        {activeModule === 'WILDFIRE' && <WildfireAiModule />}
        {activeModule === 'FLOOD' && <FloodAiModule />}
        {activeModule === 'LAB' && <AiResearchLabModule />}
      </div>
    </section>
  );
};

