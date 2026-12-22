import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import { ModuleId } from '../types/erp';
import { MODULE_DESCRIPTIONS } from '../data/moduleDescriptions';
import { MODULE_TITLES } from './Sidebar';

interface SectionIntroProps {
  moduleId: ModuleId;
}

const PREF_KEY = 'fi_hide_section_intro';

export function SectionIntro({ moduleId }: SectionIntroProps) {
  const info = MODULE_DESCRIPTIONS[moduleId];
  const [expanded, setExpanded] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(PREF_KEY) !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(PREF_KEY, expanded ? '0' : '1');
    } catch {
      // ignore storage errors
    }
  }, [expanded]);

  if (!info) return null;

  return (
    <div className="no-print mb-5 rounded-2xl border border-blue-100 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1D4ED8]">
            <Info className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-display text-xs font-bold text-slate-900">
                {MODULE_TITLES[moduleId]}
              </span>
              <span className="text-xs text-slate-600">{info.summary}</span>
            </div>
            {expanded && (
              <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-[11px] text-slate-500 sm:grid-cols-2 lg:grid-cols-3">
                {info.actions.map((act, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D4ED8]" />
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          title={expanded ? 'Ocultar guía' : 'Ver qué puedes hacer aquí'}
        >
          <span className="hidden sm:inline">{expanded ? 'Ocultar' : 'Qué puedo hacer'}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
}
