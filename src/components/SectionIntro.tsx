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
    <div className="no-print mb-5 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:px-5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-2.5">
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">
              {MODULE_TITLES[moduleId]}
            </h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600">
              {info.summary}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex shrink-0 items-center justify-center gap-1 self-start rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 sm:self-center"
        >
          <span>{expanded ? 'Ocultar guía' : 'Ver paso a paso'}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-3.5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-3.5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold text-slate-500">
              Qué puedes hacer aquí
            </p>
            <ul className="mt-2 space-y-1.5 text-[13px] text-slate-700">
              {info.actions.map((act, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
                  <span>{act}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs font-semibold text-slate-500">
              Paso a paso
            </p>
            <ol className="mt-2 space-y-1.5 text-[13px] text-slate-800">
              {info.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-4 shrink-0 font-mono text-xs font-semibold text-slate-400 tabular-nums pt-0.5">
                    {i + 1}.
                  </span>
                  <span className="leading-snug">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="lg:col-span-12">
            <div className="flex items-start gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>
                <strong className="font-semibold text-slate-700">Consejo:</strong> {info.tip}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
