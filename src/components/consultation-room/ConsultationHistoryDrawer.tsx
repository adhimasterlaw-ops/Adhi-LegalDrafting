import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  X,
  MoreHorizontal,
  Pin,
  PinOff,
  Pencil,
  Trash2,
  Check,
  MessageSquare,
  History,
  PanelLeftClose,
} from 'lucide-react';
import { useAppTheme } from '../../context/ThemeContext';
import { LegalConsultationSession } from '../../types';
import {
  formatHistoryRelativeTime,
  groupConsultationSessions,
} from '../../services/consultationHistoryService';

interface ConsultationHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: LegalConsultationSession[];
  activeSessionId: string | null;
  onSelectSession: (sessionId: string) => void;
  onNewSession: () => void;
  onTogglePin: (sessionId: string) => void;
  onRenameSession: (sessionId: string, newTitle: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onClearAllHistory: () => void;
}

export const ConsultationHistoryDrawer: React.FC<ConsultationHistoryDrawerProps> = ({
  isOpen,
  onClose,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onTogglePin,
  onRenameSession,
  onDeleteSession,
  onClearAllHistory,
}) => {
  const { theme, isLight } = useAppTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const menuContainerRef = useRef<HTMLDivElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  const groupedSessions = useMemo(
    () => groupConsultationSessions(sessions, searchQuery),
    [sessions, searchQuery]
  );

  useEffect(() => {
    if (!openMenuId) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openMenuId]);

  useEffect(() => {
    if (editingId) {
      setTimeout(() => {
        renameInputRef.current?.focus();
        renameInputRef.current?.select();
      }, 20);
    }
  }, [editingId]);

  useEffect(() => {
    if (!isOpen) {
      setOpenMenuId(null);
      setConfirmDeleteId(null);
      setConfirmClearAll(false);
    }
  }, [isOpen]);

  const startRename = (session: LegalConsultationSession) => {
    setOpenMenuId(null);
    setConfirmDeleteId(null);
    setEditingId(session.id);
    setEditingTitle(session.title);
  };

  const commitRename = (sessionId: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed.length > 0) {
      onRenameSession(sessionId, trimmed);
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const renderDrawerInner = (isMobileDrawer: boolean) => (
    <div
      className={`w-[260px] h-full flex flex-col border-r transition-colors duration-200 ${
        isLight
          ? 'bg-slate-50/95 border-slate-200 text-slate-900'
          : theme === 'amber-crimson'
          ? 'bg-[#0F131F] border-[#3B2836] text-slate-100'
          : 'bg-slate-950/95 border-slate-800 text-slate-100'
      }`}
    >
      {/* Top Section: Drawer Header + Full-Width "+ Konsultasi Baru" + Search Input */}
      <div
        className={`p-3 space-y-2.5 border-b shrink-0 ${
          isLight
            ? 'border-slate-200'
            : theme === 'amber-crimson'
            ? 'border-[#3B2836]'
            : 'border-slate-800/90'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-0.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-tight">
            <History
              className={`w-3.5 h-3.5 shrink-0 ${
                isLight
                  ? 'text-emerald-700'
                  : theme === 'amber-crimson'
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }`}
            />
            <span>Riwayat Konsultasi</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel riwayat konsultasi"
            title="Tutup panel riwayat (Perluas ruang baca)"
            className={`p-1 rounded-lg border transition-colors cursor-pointer shrink-0 ${
              isLight
                ? 'bg-white hover:bg-slate-200/80 text-slate-600 border-slate-200'
                : theme === 'amber-crimson'
                ? 'bg-[#171B2A] hover:bg-rose-950/60 text-slate-300 border-[#3B2836]'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border-slate-800'
            }`}
          >
            {isMobileDrawer ? (
              <X className="w-3.5 h-3.5" />
            ) : (
              <PanelLeftClose className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* 1. Full-Width Button: + Konsultasi Baru */}
        <button
          type="button"
          onClick={() => {
            onNewSession();
            if (isMobileDrawer) onClose();
          }}
          className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer shadow-xs ${
            isLight
              ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700'
              : theme === 'amber-crimson'
              ? 'bg-rose-700 hover:bg-rose-600 text-amber-50 border-rose-600'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
          }`}
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Konsultasi Baru</span>
        </button>

        {/* 2. Search Bar */}
        <div
          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition-colors ${
            isLight
              ? 'bg-white border-slate-300 focus-within:border-emerald-600'
              : theme === 'amber-crimson'
              ? 'bg-[#171B2A] border-[#3B2836] focus-within:border-rose-500'
              : 'bg-slate-900 border-slate-700 focus-within:border-emerald-500'
          }`}
        >
          <Search
            className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-slate-400' : 'text-slate-500'}`}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari riwayat diskusi..."
            aria-label="Cari riwayat diskusi"
            className={`w-full bg-transparent outline-none text-[11px] ${
              isLight
                ? 'text-slate-900 placeholder:text-slate-400'
                : 'text-slate-100 placeholder:text-slate-500'
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Bersihkan pencarian"
              className={`p-0.5 rounded transition-colors cursor-pointer ${
                isLight ? 'text-slate-400 hover:text-slate-700' : 'text-slate-500 hover:text-slate-200'
              }`}
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Grouped Session List */}
      <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
        {sessions.length === 0 ? (
          <div className="px-3 py-8 text-center space-y-1.5">
            <MessageSquare
              className={`w-6 h-6 mx-auto opacity-45 ${
                isLight ? 'text-slate-400' : 'text-slate-500'
              }`}
            />
            <p className={`text-[11px] font-semibold ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Belum ada riwayat diskusi
            </p>
            <p className={`text-[10px] leading-relaxed ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
              Setiap konsultasi Anda tersimpan otomatis di peramban ini.
            </p>
          </div>
        ) : groupedSessions.length === 0 ? (
          <div className="px-3 py-8 text-center space-y-1">
            <p className={`text-[11px] font-semibold ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Tidak ditemukan
            </p>
            <p className="text-[10px] text-slate-500">
              Tidak ada sesi yang cocok dengan &ldquo;{searchQuery}&rdquo;.
            </p>
          </div>
        ) : (
          groupedSessions.map((group) => (
            <div key={group.label} className="space-y-1">
              <div
                className={`px-2 text-[10px] font-bold uppercase tracking-wider flex items-center justify-between ${
                  group.label === 'Disematkan'
                    ? isLight
                      ? 'text-emerald-700'
                      : theme === 'amber-crimson'
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                    : isLight
                    ? 'text-slate-500'
                    : 'text-slate-500'
                }`}
              >
                <span>{group.label}</span>
                <span className="tabular-nums font-semibold opacity-75">{group.items.length}</span>
              </div>

              <div className="space-y-0.5">
                {group.items.map((session) => {
                  const isActive = activeSessionId === session.id;
                  const isEditing = editingId === session.id;
                  const isMenuOpen = openMenuId === session.id;
                  const isConfirmingDelete = confirmDeleteId === session.id;

                  if (isEditing) {
                    return (
                      <div
                        key={session.id}
                        className={`p-1.5 rounded-lg border flex items-center gap-1 ${
                          isLight
                            ? 'bg-white border-emerald-500'
                            : theme === 'amber-crimson'
                            ? 'bg-[#171B2A] border-rose-500'
                            : 'bg-slate-900 border-emerald-500'
                        }`}
                      >
                        <input
                          ref={renameInputRef}
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitRename(session.id);
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              cancelRename();
                            }
                          }}
                          className={`flex-1 min-w-0 bg-transparent outline-none text-[11px] font-medium px-1 ${
                            isLight ? 'text-slate-900' : 'text-slate-100'
                          }`}
                          aria-label="Ubah judul sesi"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(session.id)}
                          title="Simpan judul"
                          className="p-1 rounded hover:bg-emerald-500/20 text-emerald-500 cursor-pointer shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelRename}
                          title="Batal"
                          className="p-1 rounded hover:bg-slate-500/20 text-slate-400 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  }

                  if (isConfirmingDelete) {
                    return (
                      <div
                        key={session.id}
                        className={`p-2 rounded-lg border space-y-1.5 ${
                          isLight
                            ? 'bg-red-50 border-red-200 text-red-900'
                            : 'bg-rose-950/50 border-rose-500/40 text-rose-100'
                        }`}
                      >
                        <div className="text-[10.5px] font-semibold truncate">
                          Hapus &ldquo;{session.title}&rdquo;?
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteSession(session.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                              isLight
                                ? 'bg-white border border-slate-300 text-slate-700'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={session.id}
                      className={`group relative flex items-center gap-1.5 px-2 py-2 rounded-lg border transition-colors ${
                        isActive
                          ? isLight
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950 shadow-2xs'
                            : theme === 'amber-crimson'
                            ? 'bg-rose-950/50 border-rose-500/50 text-amber-100 shadow-2xs'
                            : 'bg-emerald-950/55 border-emerald-500/45 text-emerald-100 shadow-2xs'
                          : isLight
                          ? 'border-transparent hover:bg-slate-200/70 text-slate-700'
                          : theme === 'amber-crimson'
                          ? 'border-transparent hover:bg-[#171B2A] text-slate-300'
                          : 'border-transparent hover:bg-slate-900 text-slate-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSession(session.id);
                          setOpenMenuId(null);
                          if (isMobileDrawer) onClose();
                        }}
                        className="flex-1 min-w-0 text-left flex items-start gap-2 cursor-pointer"
                      >
                        {session.isPinned ? (
                          <Pin
                            className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                              isLight
                                ? 'text-emerald-700'
                                : theme === 'amber-crimson'
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                            }`}
                          />
                        ) : (
                          <MessageSquare
                            className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                              isActive
                                ? isLight
                                  ? 'text-emerald-700'
                                  : theme === 'amber-crimson'
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                                : 'opacity-55'
                            }`}
                          />
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="text-[11.5px] font-semibold truncate leading-snug">
                            {session.title}
                          </div>
                          <div
                            className={`text-[9.5px] mt-0.5 flex items-center gap-1.5 tabular-nums ${
                              isLight ? 'text-slate-500' : 'text-slate-400'
                            }`}
                          >
                            <span>{formatHistoryRelativeTime(session.updatedAt)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{session.messages.length} pesan</span>
                          </div>
                        </div>
                      </button>

                      {/* Small Action Menu Trigger (...) */}
                      <div
                        className="relative shrink-0"
                        ref={isMenuOpen ? menuContainerRef : undefined}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId((prev) => (prev === session.id ? null : session.id));
                          }}
                          aria-label={`Opsi untuk ${session.title}`}
                          className={`p-1 rounded-md transition-opacity cursor-pointer ${
                            isMenuOpen || isActive
                              ? 'opacity-100'
                              : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                          } ${
                            isLight
                              ? 'hover:bg-slate-300/70 text-slate-600'
                              : 'hover:bg-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          <MoreHorizontal className="w-3.5 h-3.5" />
                        </button>

                        {isMenuOpen && (
                          <div
                            className={`absolute right-0 top-7 w-40 rounded-xl border shadow-xl py-1 z-40 ${
                              isLight
                                ? 'bg-white border-slate-200 text-slate-800'
                                : theme === 'amber-crimson'
                                ? 'bg-[#191321] border-[#4A2536] text-slate-100'
                                : 'bg-slate-900 border-slate-700 text-slate-100'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onTogglePin(session.id);
                                setOpenMenuId(null);
                              }}
                              className={`w-full px-2.5 py-1.5 text-left text-[11px] font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                                isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                              }`}
                            >
                              {session.isPinned ? (
                                <PinOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              ) : (
                                <Pin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              )}
                              <span>{session.isPinned ? 'Lepas Sematan' : 'Sematkan'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => startRename(session)}
                              className={`w-full px-2.5 py-1.5 text-left text-[11px] font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                                isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                              }`}
                            >
                              <Pencil className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                              <span>Ubah Judul</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setConfirmDeleteId(session.id);
                              }}
                              className={`w-full px-2.5 py-1.5 text-left text-[11px] font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                                isLight
                                  ? 'text-red-700 hover:bg-red-50'
                                  : 'text-rose-300 hover:bg-rose-950/60'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Hapus Sesi</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Bottom Footer: Hapus Semua Riwayat */}
      <div
        className={`p-2.5 border-t shrink-0 ${
          isLight
            ? 'border-slate-200 bg-slate-100/70'
            : theme === 'amber-crimson'
            ? 'border-[#3B2836] bg-[#14101C]'
            : 'border-slate-800/90 bg-slate-900/40'
        }`}
      >
        {confirmClearAll ? (
          <div className="space-y-1.5 px-1">
            <div className="text-[10.5px] font-semibold">
              Hapus seluruh {sessions.length} riwayat sesi?
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClearAllHistory();
                  setConfirmClearAll(false);
                }}
                className="flex-1 py-1 px-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10.5px] font-bold cursor-pointer"
              >
                Ya, Hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className={`flex-1 py-1 px-2 rounded-lg text-[10.5px] font-semibold cursor-pointer ${
                  isLight
                    ? 'bg-white border border-slate-300 text-slate-700'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                Batal
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClearAll(true)}
            disabled={sessions.length === 0}
            className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              isLight
                ? 'text-slate-600 hover:text-red-700 hover:bg-red-50'
                : 'text-slate-400 hover:text-rose-300 hover:bg-rose-950/40'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>Hapus Semua Riwayat</span>
          </button>
        )}
      </div>
    </div>
  );

  if (!isOpen) return null;

  return (
    <>
      {/* Desktop Inline Collapsible Sub-Sidebar (260px) */}
      <aside aria-label="Riwayat Sesi Konsultasi" className="hidden md:block shrink-0 h-full">
        {renderDrawerInner(false)}
      </aside>

      {/* Mobile Overlay Drawer */}
      <div className="md:hidden absolute inset-0 z-30 flex">
        <div
          className="fixed inset-0 md:hidden bg-black/50 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
        <aside
          aria-label="Riwayat Sesi Konsultasi"
          className="relative z-10 h-full shadow-2xl"
        >
          {renderDrawerInner(true)}
        </aside>
      </div>
    </>
  );
};
