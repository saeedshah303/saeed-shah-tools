import React, { useState } from 'react';
import { ArrowLeft, Star, RotateCcw, HelpCircle, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { ToolDefinition } from '../../types/tools';
import { getCategoryById, TOOLS_CATALOG } from '../../data/toolsCatalog';
import { useApp } from '../../context/AppContext';
import { ToolIcon } from './ToolIcon';

interface ToolShellProps {
  tool: ToolDefinition;
  onReset?: () => void;
  progress?: number | null;
  progressLabel?: string;
  children: React.ReactNode;
}

export function ToolShell({ tool, onReset, progress, progressLabel, children }: ToolShellProps) {
  const { closeTool, isFavorite, toggleFavorite, openTool } = useApp();
  const [showInstructions, setShowInstructions] = useState(false);
  const category = getCategoryById(tool.category);
  const fav = isFavorite(tool.id);

  const relatedTools = TOOLS_CATALOG.filter(
    (t) => t.category === tool.category && t.id !== tool.id
  ).slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb & Actions Row */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={closeTool}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            All Tools
          </button>
          <div className="hidden sm:flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span>{category?.name}</span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">{tool.name}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => toggleFavorite(tool.id)}
            aria-pressed={fav}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              fav
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Star className={`h-4 w-4 ${fav ? 'fill-amber-500 text-amber-500' : ''}`} />
            {fav ? 'Saved' : 'Favorite'}
          </button>
        </div>
      </div>

      {/* Tool Title & Description */}
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-blue-600 text-white">
            <ToolIcon name={tool.iconName} className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              {tool.name}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">
              {tool.description}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                <ShieldCheck className="h-3.5 w-3.5" />
                Local browser processing
              </span>
              <span aria-hidden="true">·</span>
              <span>{category?.name}</span>
              <span aria-hidden="true">·</span>
              <span>Saeed Shah Tools</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowInstructions((v) => !v)}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <HelpCircle className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          How to use
          {showInstructions ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Collapsible Instructions */}
      {showInstructions && (
        <div className="mb-6 rounded-xl border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900/60 dark:bg-blue-950/30">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Instructions for {tool.name}
          </h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
            {tool.instructions.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {/* Progress Bar */}
      {typeof progress === 'number' && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
            <span>{progressLabel || 'Processing locally...'}</span>
            <span className="font-mono tabular-nums">{Math.round(progress)}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full bg-blue-600 transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>
      )}

      {/* Main Tool Workspace */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        {children}
      </div>

      {/* Related Tools */}
      {relatedTools.length > 0 && (
        <div className="mt-10 border-t border-slate-200 pt-8 dark:border-slate-800">
          <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            More in {category?.name}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {relatedTools.map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => openTool(rel.id)}
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-blue-500 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500 dark:hover:bg-slate-800/70"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                  <ToolIcon name={rel.iconName} className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {rel.name}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {rel.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
