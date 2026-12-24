import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle, Lightbulb } from 'lucide-react';
import { ModuleId } from '../types/erp';
import { MODULE_DESCRIPTIONS } from '../data/moduleDescriptions';
import { MODULE_TITLES } from './Sidebar';

interface SectionIntroProps {
  moduleId: ModuleId;
}

const PREF_KEY = 'fi_hide_section_intro_v2';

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
    <div className="no-print mb-5 rounded-2xl border border-blue-200 bg-white px-4 py-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] sm:px-5 sm:py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
            <HelpCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold text-slate-900 sm:text-base">
              Guía de {MODULE_TITLES[moduleId]}
            </h2>
            <p className="mt-0.5 text-sm leading-relaxed text-slate-700">
              {info.summary}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <span>{expanded ? 'Ocultar paso a paso' : 'Ver paso a paso'}</span>
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              ¿Qué puedes hacer aquí?
            </p>
            <ul className="mt-2 space-y-2 text-sm text-slate-700">
              {info.actions.map((act, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#1D4ED8]" />
                  <span>{act}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Paso a paso
            </p>
            <ol className="mt-2 space-y-2 text-sm text-slate-800">
              {info.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <span className="pt-0.5 leading-snug">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="lg:col-span-12">
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-sm text-amber-900">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Consejo:</strong> {info.tip}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
