import React, { useState } from 'react';
import { motion } from 'motion/react';
import { AudioWaveform, BookmarkPlus, Clock, Edit3, Play, Trash2 } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import type { AudioPreset } from '../types/audio';
import { formatDuration, getPresetTargetHz } from '../utils/audioMath';
import { triggerHaptic } from '../utils/haptics';
import { AccordionGroup, AccordionSliderRow } from './ios/AccordionSliderRow';
import { IOSLargeTitleHeader } from './ios/IOSLargeTitleHeader';
import {
  IOSBottomSheet,
  IOSButton,
  IOS_SPRING_RELEASE,
  IOS_TAP_GESTURE,
} from './ios/IOSSpringControls';

export const PresetsView: React.FC = () => {
  const {
    presets,
    activePresetId,
    activeBand,
    loadPreset,
    saveCustomPreset,
    renameCustomPreset,
    deleteCustomPreset,
    setSection,
  } = useStudio();

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const builtInPresets = presets.filter((p) => p.isBuiltIn);
  const customPresets = presets.filter((p) => !p.isBuiltIn);

  const handleSaveCurrent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    saveCustomPreset(newName.trim(), newDesc.trim());
    setNewName('');
    setNewDesc('');
    setCreateOpen(false);
  };

  const renderPresetRow = (preset: AudioPreset, idx: number, showManage: boolean) => {
    const hz = getPresetTargetHz(preset);
    const isActive = activePresetId === preset.id;
    const isBandActive = activeBand === preset.band;
    const isEditing = editingId === preset.id;

    return (
      <React.Fragment key={preset.id}>
        {idx > 0 && <div className="ios-separator ml-4" />}
        <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1 flex-1">
            {isEditing ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  className="w-full max-w-xs min-h-[44px] rounded-[9px] bg-[var(--ios-bg-tertiary)] px-3 py-1.5 ios-body text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.09),inset_0_0_0_1px_rgba(255,255,255,0.06)] focus:outline-none focus:ring-2 focus:ring-[var(--env-accent-primary)]"
                />
                <IOSButton
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    renameCustomPreset(preset.id, renameDraft);
                    setEditingId(null);
                  }}
                >
                  Save
                </IOSButton>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0 theme-morph"
                  style={{
                    backgroundColor: isBandActive
                      ? 'var(--env-accent-primary)'
                      : 'var(--ios-label-tertiary)',
                  }}
                />
                <h3 className="ios-headline text-white">{preset.name}</h3>
                {isActive && (
                  <span className="ios-caption font-semibold text-[var(--env-accent-primary)]">
                    · Loaded
                  </span>
                )}
              </div>
            )}

            <p className="ios-subhead text-white/65">{preset.description}</p>
            <div className="ios-caption font-mono-ios text-white/55">
              {preset.band.toUpperCase()} · {preset.method.toUpperCase()} · {hz.toFixed(1)} Hz · {preset.durationMinutes} min
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <IOSButton
              variant="primary"
              size="sm"
              onClick={async () => {
                await loadPreset(preset, true);
                setSection('studio');
              }}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Play now</span>
            </IOSButton>

            <IOSButton
              variant="secondary"
              size="sm"
              onClick={async () => {
                await loadPreset(preset, false);
                setSection('studio');
              }}
            >
              <AudioWaveform className="h-3.5 w-3.5" />
              <span>Load</span>
            </IOSButton>

            {showManage && !isEditing && (
              <>
                <motion.button
                  type="button"
                  whileTap={IOS_TAP_GESTURE}
                  transition={IOS_SPRING_RELEASE}
                  onClick={() => {
                    triggerHaptic(10);
                    setEditingId(preset.id);
                    setRenameDraft(preset.name);
                  }}
                  aria-label={`Rename ${preset.name}`}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] bg-[var(--ios-bg-tertiary)] text-white/80 hover:text-white specular-sheen cursor-pointer"
                >
                  <Edit3 className="h-4 w-4" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={IOS_TAP_GESTURE}
                  transition={IOS_SPRING_RELEASE}
                  onClick={() => {
                    triggerHaptic(10);
                    if (window.confirm('Delete this preset? This cannot be undone.')) deleteCustomPreset(preset.id);
                  }}
                  aria-label={`Delete ${preset.name}`}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] bg-[var(--ios-bg-tertiary)] text-[var(--ios-red)] hover:bg-[#FF453A]/15 specular-sheen cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </motion.button>
              </>
            )}
          </div>
        </div>
      </React.Fragment>
    );
  };

  return (
    <div className="space-y-6">
      <IOSLargeTitleHeader
        title="Presets"
        eyebrow="Curated & LocalStorage User Presets"
        rightAccessory={
          <IOSButton variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
            <BookmarkPlus className="h-4 w-4" />
            <span>Save Current Mix</span>
          </IOSButton>
        }
      />

      <section className="space-y-2">
        <h2 className="ios-caption uppercase tracking-wider text-white/55 px-1">Built-In Studio Presets</h2>
        <div className="ios-card-grouped">
          {builtInPresets.map((p, idx) => renderPresetRow(p, idx, false))}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="ios-caption uppercase tracking-wider text-white/55 px-1">Custom Presets</h2>
        {customPresets.length === 0 ? (
          <div
            data-testid="empty-custom-presets"
            className="ios-card py-9 px-5 flex flex-col items-center text-center gap-3"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-[10px] bg-[var(--ios-bg-tertiary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)] text-white/75">
              <BookmarkPlus className="h-5 w-5" />
            </div>
            <div className="space-y-1 max-w-md">
              <h3 className="ios-headline text-white">Your Personal Library Is Empty</h3>
              <p className="ios-subhead text-white/60">
                Dial in a carrier frequency, beat interval, and ambient mix in Studio, then save it locally for instant recall.
              </p>
            </div>
            <IOSButton variant="tinted" size="sm" onClick={() => setCreateOpen(true)}>
              <BookmarkPlus className="h-4 w-4" />
              <span>Save Current Mix</span>
            </IOSButton>
          </div>
        ) : (
          <div className="ios-card-grouped">
            {customPresets.map((p, idx) => renderPresetRow(p, idx, true))}
          </div>
        )}
      </section>

      <IOSBottomSheet open={createOpen} onClose={() => setCreateOpen(false)} title="New Custom Preset">
        <form onSubmit={handleSaveCurrent} className="mt-3 space-y-4">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Preset Name"
            maxLength={60}
            required
            className="w-full min-h-[44px] rounded-[10px] bg-[var(--ios-bg-tertiary)] px-3.5 py-3 ios-body text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.09),inset_0_0_0_1px_rgba(255,255,255,0.06)] focus:outline-none focus:ring-2 focus:ring-[var(--env-accent-primary)]"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Description (optional)"
            maxLength={120}
            className="w-full min-h-[44px] rounded-[10px] bg-[var(--ios-bg-tertiary)] px-3.5 py-3 ios-body text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.09),inset_0_0_0_1px_rgba(255,255,255,0.06)] focus:outline-none focus:ring-2 focus:ring-[var(--env-accent-primary)]"
          />
          <IOSButton type="submit" variant="primary" fullWidth>
            Save Preset
          </IOSButton>
        </form>
      </IOSBottomSheet>
    </div>
  );
};

export const SessionsView: React.FC = () => {
  const { sessions, clearSessions, durationMinutes, setDurationMinutes, setSection } = useStudio();

  const totalMinutes = sessions.reduce((acc, s) => acc + s.completedMinutes, 0);

  return (
    <div className="space-y-6">
      <IOSLargeTitleHeader
        title="Sessions"
        eyebrow="Local Playback Log"
        rightAccessory={
          sessions.length > 0 ? (
            <IOSButton variant="destructive" size="sm" onClick={clearSessions}>
              <Trash2 className="h-4 w-4" />
              <span>Clear History</span>
            </IOSButton>
          ) : undefined
        }
      />

      {/* Quick Session Timer Card */}
      <AccordionGroup>
        <section className="ios-card space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="ios-headline text-white">Default Session Duration</h2>
              <p className="ios-caption text-white/60">Choose a quick timer or expand custom duration</p>
            </div>
            <span className="font-mono-ios text-[20px] font-bold text-[var(--env-accent-primary)] theme-morph">
              {durationMinutes} min
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {[5, 10, 15, 20, 30, 45, 60].map((mins) => (
              <IOSButton
                key={mins}
                variant={durationMinutes === mins ? 'tinted' : 'secondary'}
                size="sm"
                onClick={() => setDurationMinutes(mins)}
              >
                {mins} min
              </IOSButton>
            ))}
          </div>

          <div className="rounded-[10px] bg-[var(--ios-bg-system)]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),inset_0_0_0_1px_rgba(255,255,255,0.04)] overflow-hidden">
            <AccordionSliderRow
              id="sessions-custom-timer"
              testId="accordion-sessions-timer"
              label="Custom Session Timer"
              value={durationMinutes}
              defaultValue={25}
              min={1}
              max={180}
              step={1}
              unit="min"
              decimals={0}
              onChange={setDurationMinutes}
            />
          </div>
        </section>
      </AccordionGroup>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="ios-card">
          <div className="ios-caption text-white/60">Logged Sessions</div>
          <div className="ios-title1 text-white mt-1 tabular-nums">{sessions.length}</div>
        </div>
        <div className="ios-card">
          <div className="ios-caption text-white/60">Total Listening</div>
          <div className="ios-title1 text-white mt-1 tabular-nums">{totalMinutes.toFixed(1)} min</div>
        </div>
        <div className="ios-card">
          <div className="ios-caption text-white/60">Completed Runs</div>
          <div className="ios-title1 text-white mt-1 tabular-nums">
            {sessions.filter((s) => s.completed).length}
          </div>
        </div>
      </div>

      {/* History List */}
      <section className="space-y-2">
        <h2 className="ios-caption uppercase tracking-wider text-white/55 px-1">Recent Log</h2>
        {sessions.length === 0 ? (
          <div
            data-testid="empty-sessions-log"
            className="ios-card py-9 px-5 flex flex-col items-center text-center gap-3"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-[10px] bg-[var(--ios-bg-tertiary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)] text-white/75">
              <Clock className="h-5 w-5" />
            </div>
            <div className="space-y-1 max-w-md">
              <h3 className="ios-headline text-white">No completed sessions yet</h3>
              <p className="ios-subhead text-white/60">
                Start a rhythmic focus, meditation, or sleep session in Studio to track your duration and brainwave bands locally.
              </p>
            </div>
            <IOSButton variant="tinted" size="sm" onClick={() => setSection('studio')}>
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Open Studio</span>
            </IOSButton>
          </div>
        ) : (
          <div className="ios-card-grouped">
            {sessions.map((sess, idx) => (
              <React.Fragment key={sess.id}>
                {idx > 0 && <div className="ios-separator ml-4" />}
                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="ios-headline text-white truncate">{sess.name}</div>
                    <div className="ios-caption text-white/60">
                      {sess.band.toUpperCase()} · {sess.method} · {sess.targetHz.toFixed(1)} Hz ·{' '}
                      {new Date(sess.startedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-ios ios-subhead font-semibold text-white">
                      {sess.completedMinutes} min
                    </div>
                    <div className="ios-caption text-white/55">
                      {sess.completed ? 'Completed' : `of ${formatDuration(sess.durationMinutes * 60)}`}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
