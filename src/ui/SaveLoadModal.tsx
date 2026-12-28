import { useEffect, useRef, useState } from 'react';
import { Download, FolderOpen, Save, Trash2, Upload, X } from 'lucide-react';
import { GameState } from '../core/types';
import { useI18n } from '../i18n/i18n';
import {
  deleteSaveSlot,
  exportSaveAsJsonFile,
  listSaveSlots,
  loadGameFromSlot,
  parseAndValidateSave,
  SAVE_SLOTS,
  SaveMetadata,
  saveGameToSlot,
  SaveSlotId,
} from '../storage/saveSystem';

interface SaveLoadModalProps {
  mode: 'save' | 'load';
  currentGameState: GameState | null;
  onLoad: (state: GameState) => void;
  onClose: () => void;
  onAutosaveChanged?: (exists: boolean) => void;
}

export function SaveLoadModal({
  mode,
  currentGameState,
  onLoad,
  onClose,
  onAutosaveChanged,
}: SaveLoadModalProps) {
  const { lang, t, pluralPlayers } = useI18n();
  const [slots, setSlots] = useState<Record<SaveSlotId, SaveMetadata | null>>({
    autosave: null,
    slot1: null,
    slot2: null,
    slot3: null,
  });
  const [status, setStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    const data = await listSaveSlots();
    setSlots(data);
    onAutosaveChanged?.(Boolean(data.autosave));
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleSave = async (slotId: SaveSlotId) => {
    if (!currentGameState) return;
    await saveGameToSlot(slotId, currentGameState);
    setStatus(`Saved Turn ${currentGameState.turnNumber} to ${slotId}.`);
    await refresh();
  };

  const handleLoad = async (slotId: SaveSlotId) => {
    const res = await loadGameFromSlot(slotId);
    if (!res.ok) {
      setStatus(res.error);
      return;
    }
    onLoad(res.envelope.gameState);
    onClose();
  };

  const handleDelete = async (slotId: SaveSlotId) => {
    await deleteSaveSlot(slotId);
    setStatus(`Cleared ${slotId}.`);
    await refresh();
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseAndValidateSave(text);
    if (!parsed.ok) {
      setStatus(parsed.error);
      return;
    }
    onLoad(parsed.envelope.gameState);
    onClose();
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 520 }}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {mode === 'save' ? <Save size={20} color="#1F9D6B" /> : <FolderOpen size={20} color="#2D7DD2" />}
            {mode === 'save' ? t('saveTitle') : t('loadTitle')}
          </h2>
          <button className="btn btn-ghost icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
          {SAVE_SLOTS.map((slotId) => {
            const meta = slots[slotId];
            const isAuto = slotId === 'autosave';
            return (
              <div
                key={slotId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  background: '#fffdf8',
                  border: '1.5px solid var(--border)',
                  borderRadius: 12,
                  padding: '10px 12px',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>
                    {isAuto ? t('autosave') : `${t('slot')} ${slotId.replace('slot', '')}`}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {meta
                      ? `${t('turn')} ${meta.turnNumber} · ${pluralPlayers(meta.playerCount)} · ${meta.activePlayerName}${meta.themeName ? ` · ${meta.themeName}` : ''} · ${new Date(meta.savedAt).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')}`
                      : t('empty')}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  {mode === 'save' && !isAuto && currentGameState && (
                    <button className="btn btn-primary btn-sm" onClick={() => handleSave(slotId)}>
                      {t('saveBtn')}
                    </button>
                  )}
                  {meta && (
                    <>
                      <button className="btn btn-amber btn-sm" onClick={() => handleLoad(slotId)}>
                        {t('loadBtn')}
                      </button>
                      <button
                        className="btn btn-ghost icon-btn"
                        aria-label={t('close')}
                        onClick={() => handleDelete(slotId)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: status ? 10 : 0 }}>
          {currentGameState && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => exportSaveAsJsonFile(currentGameState)}
            >
              <Download size={14} /> {t('exportJson')}
            </button>
          )}
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} /> {t('importJson')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
        </div>

        {status && (
          <div style={{ fontSize: 12, fontWeight: 700, color: '#1F9D6B', marginTop: 8 }}>{status}</div>
        )}
      </div>
    </div>
  );
}
