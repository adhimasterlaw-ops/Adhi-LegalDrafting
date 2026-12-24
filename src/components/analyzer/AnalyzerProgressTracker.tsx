import React from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  AlertTriangle,
  SkipForward,
  RotateCcw,
  ChevronRight,
  ListChecks,
} from 'lucide-react';
import { useAppTheme } from '../../context/ThemeContext';
import {
  AnalyzerLegalProductType,
  AnalyzerStageId,
  AnalyzerStageItem,
} from '../../types';
import { getStageDisplayBadge } from '../../services/draftAnalyzerService';

interface AnalyzerProgressTrackerProps {
  stages: AnalyzerStageItem[];
  legalProductType: AnalyzerLegalProductType;
  isRunning: boolean;
  onRetryStage?: (stageId: AnalyzerStageId) => void;
  onSelectStage?: (stageId: AnalyzerStageId) => void;
  activeJumpStageId?: AnalyzerStageId | null;
}

export const AnalyzerProgressTracker: React.FC<AnalyzerProgressTrackerProps> = ({
  stages,
  legalProductType,
  isRunning,
  onRetryStage,
  onSelectStage,
  activeJumpStageId,
}) => {
  const { theme, isLight } = useAppTheme();

  const completedCount = stages.filter(
    (s) => s.status === 'completed' || s.status === 'skipped'
  ).length;
  const activeStage = stages.find((s) => s.status === 'analyzing');
  const progressPercent = Math.round(
    ((completedCount + (activeStage ? 0.5 : 0)) / Math.max(stages.length, 1)) * 100
  );

  const getStatusLabel = (status: AnalyzerStageItem['status']) => {
    switch (status) {
      case 'analyzing':
        return 'Sedang Menganalisis';
      case 'completed':
        return 'Selesai';
      case 'skipped':
        return 'Terverifikasi';
      case 'error':
        return 'Error';
      default:
        return 'Menunggu';
    }
  };

  const renderStatusIcon = (status: AnalyzerStageItem['status']) => {
    switch (status) {
      case 'analyzing':
        return (
          <Loader2
            className={`w-4 h-4 animate-spin shrink-0 ${
              isLight
                ? 'text-emerald-700'
                : theme === 'amber-crimson'
                ? 'text-amber-300'
                : 'text-amber-400'
            }`}
          />
        );
      case 'completed':
      case 'skipped':
        return (
          <CheckCircle2
            className={`w-4 h-4 shrink-0 ${
              isLight ? 'text-emerald-700' : 'text-emerald-400'
            }`}
          />
        );
      case 'error':
        return (
          <AlertTriangle
            className={`w-4 h-4 shrink-0 ${
              isLight ? 'text-red-600' : 'text-rose-400'
            }`}
          />
        );
      default:
        return (
          <Clock
            className={`w-4 h-4 shrink-0 ${
              isLight ? 'text-slate-400' : 'text-slate-500'
            }`}
          />
        );
    }
  };

  const getStatusBadgeClasses = (status: AnalyzerStageItem['status']) => {
    if (status === 'analyzing') {
      return isLight
        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
        : theme === 'amber-crimson'
        ? 'bg-amber-950/70 text-amber-300 border-amber-500/40'
        : 'bg-amber-950/70 text-amber-300 border-amber-500/40';
    }
    if (status === 'completed' || status === 'skipped') {
      return isLight
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/30';
    }
    if (status === 'error') {
      return isLight
        ? 'bg-red-50 text-red-700 border-red-200'
        : 'bg-rose-950/70 text-rose-300 border-rose-500/40';
    }
    return isLight
      ? 'bg-slate-100 text-slate-600 border-slate-200'
      : 'bg-slate-800/70 text-slate-400 border-slate-700';
  };

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 shadow-lg transition-colors duration-200 ${
        isLight
          ? 'bg-white border-slate-300 shadow-slate-200/70'
          : theme === 'amber-crimson'
          ? 'bg-[#121622] border-[#3B2836]'
          : 'bg-slate-900/90 border-slate-800'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div
            className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors duration-200 ${
              isLight
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : theme === 'amber-crimson'
                ? 'bg-rose-950/70 border-rose-500/40 text-amber-300'
                : 'bg-emerald-950/70 border-emerald-500/30 text-emerald-300'
            }`}
          >
            <ListChecks className="w-4 h-4" />
          </div>
          <div>
            <h3
              className={`text-xs font-bold uppercase tracking-wider ${
                isLight ? 'text-slate-900' : 'text-slate-100'
              }`}
            >
              Real-Time Sequential Progress Tracker
            </h3>
            <p
              className={`text-[11px] ${
                isLight ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              Audit yuridis sistematis {stages.length} tahap berurutan ({completedCount}/{stages.length} selesai)
            </p>
          </div>
        </div>
        <span
          className={`text-xs font-mono font-bold px-2 py-0.5 rounded-md border ${
            isLight
              ? 'bg-slate-100 border-slate-200 text-slate-800'
              : theme === 'amber-crimson'
              ? 'bg-[#0B0F19] border-[#3B2836] text-amber-300'
              : 'bg-slate-950 border-slate-700 text-emerald-300'
          }`}
        >
          {progressPercent}%
        </span>
      </div>

      {/* Progress Bar */}
      <div
        className={`w-full h-2 rounded-full overflow-hidden mb-4 ${
          isLight ? 'bg-slate-200' : 'bg-slate-800'
        }`}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            isLight
              ? 'bg-emerald-700'
              : theme === 'amber-crimson'
              ? 'bg-gradient-to-r from-rose-600 to-amber-500'
              : 'bg-gradient-to-r from-emerald-600 to-amber-400'
          }`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Active Stage Banner */}
      {isRunning && activeStage && (
        <div
          className={`mb-3 px-3 py-2 rounded-xl border text-[11px] flex items-center gap-2 transition-colors duration-200 ${
            isLight
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : theme === 'amber-crimson'
              ? 'bg-rose-950/40 border-rose-500/30 text-amber-200'
              : 'bg-amber-950/30 border-amber-500/30 text-amber-200'
          }`}
        >
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span className="truncate">
            <strong>Tahap {activeStage.order}:</strong> {activeStage.title} sedang dijalankan...
          </span>
        </div>
      )}

      {/* Stage List */}
      <ol className="space-y-2">
        {stages.map((stage) => {
          const specialBadge = getStageDisplayBadge(stage.id, legalProductType);
          const isClickable = stage.status === 'completed' && Boolean(onSelectStage);
          const isActiveJump = activeJumpStageId === stage.id;

          return (
            <li
              key={stage.id}
              onClick={() => {
                if (isClickable && onSelectStage) onSelectStage(stage.id);
              }}
              className={`group rounded-xl border p-3 transition-all duration-200 ${
                isClickable ? 'cursor-pointer' : ''
              } ${
                stage.status === 'analyzing'
                  ? isLight
                    ? 'bg-emerald-50/70 border-emerald-400 shadow-xs'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950/35 border-amber-500/50'
                    : 'bg-slate-800/90 border-amber-500/50'
                  : stage.status === 'error'
                  ? isLight
                    ? 'bg-red-50/70 border-red-300'
                    : 'bg-rose-950/25 border-rose-500/40'
                  : isActiveJump
                  ? isLight
                    ? 'bg-emerald-50 border-emerald-400'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950/30 border-rose-500/50'
                    : 'bg-emerald-950/30 border-emerald-500/40'
                  : isLight
                  ? 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  : theme === 'amber-crimson'
                  ? 'bg-[#0D111C] border-[#2E202B] hover:border-[#4A2536]'
                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5">{renderStatusIcon(stage.status)}</div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          isLight
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        Tahap {stage.order}
                      </span>
                      <span
                        className={`text-xs font-bold leading-snug ${
                          isLight ? 'text-slate-900' : 'text-slate-100'
                        }`}
                      >
                        {stage.title}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] mt-1 leading-relaxed ${
                        isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      {stage.description}
                    </p>
                    {specialBadge && (
                      <div className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold">
                        <SkipForward className="w-3 h-3 opacity-75" />
                        <span
                          className={
                            legalProductType === 'SK'
                              ? isLight
                                ? 'text-emerald-700'
                                : 'text-amber-300'
                              : isLight
                              ? 'text-slate-600'
                              : 'text-slate-400'
                          }
                        >
                          {specialBadge}
                        </span>
                      </div>
                    )}
                    {stage.status === 'error' && stage.errorMessage && (
                      <p
                        className={`text-[11px] mt-1.5 font-medium ${
                          isLight ? 'text-red-700' : 'text-rose-300'
                        }`}
                      >
                        {stage.errorMessage}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${getStatusBadgeClasses(
                      stage.status
                    )}`}
                  >
                    {getStatusLabel(stage.status)}
                  </span>

                  {stage.status === 'error' && onRetryStage && !isRunning && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRetryStage(stage.id);
                      }}
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border cursor-pointer transition-colors ${
                        isLight
                          ? 'bg-white border-red-300 text-red-700 hover:bg-red-50'
                          : 'bg-rose-950 border-rose-500/40 text-rose-200 hover:bg-rose-900'
                      }`}
                    >
                      <RotateCcw className="w-2.5 h-2.5" />
                      Ulangi
                    </button>
                  )}

                  {isClickable && (
                    <span
                      className={`inline-flex items-center text-[10px] font-medium opacity-75 group-hover:opacity-100 ${
                        isLight ? 'text-emerald-700' : 'text-slate-300'
                      }`}
                    >
                      Lihat <ChevronRight className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
