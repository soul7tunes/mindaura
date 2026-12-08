import React, { useMemo, useState } from 'react';
import { Minus, Music, Plus } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { SOUND_LIBRARY } from '../data/soundLibrary';
import { AccordionGroup, AccordionSliderRow } from './ios/AccordionSliderRow';
import { IOSLargeTitleHeader } from './ios/IOSLargeTitleHeader';
import { IOSButton, IOSPlayPauseIcon, IOSSegmentedControl } from './ios/IOSSpringControls';

type CategoryFilter = 'All' | 'Nature' | 'Noise Colors' | 'Musical Ambience';

const CATEGORY_OPTIONS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'All', label: 'All' },
  { id: 'Nature', label: 'Nature' },
  { id: 'Noise Colors', label: 'Noise' },
  { id: 'Musical Ambience', label: 'Ambient' },
];

export const SoundLibraryView: React.FC = () => {
  const {
    layers,
    addLayer,
    removeLayer,
    setLayerVolume,
    togglePreviewSound,
    previewingSoundId,
    setSection,
  } = useStudio();
  const [category, setCategory] = useState<CategoryFilter>('All');

  const filtered = useMemo(
    () => (category === 'All' ? SOUND_LIBRARY : SOUND_LIBRARY.filter((s) => s.category === category)),
    [category]
  );

  return (
    <div className="space-y-6">
      <IOSLargeTitleHeader
        title="Sound Library"
        eyebrow="Procedural Web Audio DSP · Zero External Audio Files"
        rightAccessory={
          <IOSButton variant="tinted" size="sm" onClick={() => setSection('studio')}>
            <span>Open Studio Mixer ({layers.length})</span>
          </IOSButton>
        }
      />

      <IOSSegmentedControl
        ariaLabel="Filter sound categories"
        options={CATEGORY_OPTIONS}
        value={category}
        onChange={setCategory}
      />

      <AccordionGroup>
        <div className="ios-card-grouped">
          {filtered.map((sound, idx) => {
            const isPreviewing = previewingSoundId === sound.id;
            const existingLayer = layers.find((l) => l.soundId === sound.id);
            const inMixer = Boolean(existingLayer?.enabled);
            const defaultPct = Math.round(sound.defaultVolume * 100);

            return (
              <React.Fragment key={sound.id}>
                {idx > 0 && <div className="ios-separator ml-4" />}
                <div className="px-4 py-4 space-y-2.5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-[var(--ios-bg-tertiary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)] text-white/85">
                        <Music className="h-[19px] w-[19px]" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="ios-headline text-white">{sound.name}</h2>
                          <span className="ios-caption text-white/55">· {sound.category}</span>
                        </div>
                        <p className="ios-subhead text-white/70">{sound.description}</p>
                        <p className="ios-caption font-mono-ios text-white/50">{sound.synthesisMethod}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 sm:pl-3">
                      <IOSButton
                        variant={isPreviewing ? 'tinted' : 'secondary'}
                        size="sm"
                        onClick={() => togglePreviewSound(sound.id)}
                        className="min-w-[104px]"
                      >
                        <IOSPlayPauseIcon isPlaying={isPreviewing} size={14} />
                        <span>{isPreviewing ? 'Stop' : 'Preview'}</span>
                      </IOSButton>

                      <IOSButton
                        variant={inMixer ? 'tinted' : 'secondary'}
                        size="sm"
                        aria-pressed={inMixer}
                        aria-label={inMixer ? `Remove ${sound.name}` : `Add ${sound.name}`}
                        data-testid={`sound-toggle-${sound.id}`}
                        onClick={() =>
                          inMixer && existingLayer ? removeLayer(existingLayer.id) : addLayer(sound.id)
                        }
                        className="min-w-[104px]"
                      >
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
                          {inMixer ? (
                            <Minus className="h-4 w-4" strokeWidth={2.6} />
                          ) : (
                            <Plus className="h-4 w-4" strokeWidth={2.6} />
                          )}
                        </span>
                        <span>{inMixer ? 'Remove' : 'Add'}</span>
                      </IOSButton>
                    </div>
                  </div>

                  {existingLayer && (
                    <div className="rounded-[10px] bg-[var(--ios-bg-system)]/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),inset_0_0_0_1px_rgba(255,255,255,0.04)] overflow-hidden">
                      <AccordionSliderRow
                        id={`library-layer-${existingLayer.id}`}
                        testId={`accordion-library-${sound.id}`}
                        label={`${sound.name} Mix Volume`}
                        value={Math.round(existingLayer.volume * 100)}
                        defaultValue={defaultPct}
                        min={0}
                        max={100}
                        step={1}
                        unit="%"
                        decimals={0}
                        onChange={(pct) => setLayerVolume(existingLayer.id, pct / 100)}
                      />
                    </div>
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </AccordionGroup>
    </div>
  );
};
