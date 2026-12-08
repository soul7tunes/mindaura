import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, ChevronDown, ExternalLink } from 'lucide-react';
import { ADDITIONAL_EEG_RHYTHMS, BRAINWAVE_BANDS } from '../data/brainwaves';
import { ASSET_LICENSE_REGISTER } from '../data/soundLibrary';
import { SCIENCE_REFERENCES, SCIENCE_SECTIONS } from '../data/scienceContent';
import { triggerHaptic } from '../utils/haptics';
import { IOSLargeTitleHeader } from './ios/IOSLargeTitleHeader';
import { IOS_SPRING_RELEASE, IOS_TAP_GESTURE } from './ios/IOSSpringControls';

export const ScienceCenterView: React.FC = () => {
  const [openId, setOpenId] = useState<string>(SCIENCE_SECTIONS[0].id);

  return (
    <div className="space-y-6">
      <IOSLargeTitleHeader
        title="Science Center"
        eyebrow="Acoustics & Electrophysiology Primer"
      />

      {/* Explicit Non-Medical Disclaimer */}
      <div className="ios-card shadow-[inset_0_1px_0_rgba(255,159,10,0.22),inset_0_0_0_1px_rgba(255,159,10,0.16)] flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-[var(--ios-orange)] shrink-0 mt-0.5" />
        <p className="ios-subhead text-white/85">
          <strong>Educational Acoustic Tool:</strong> MindAura generates synthesized audio tones and ambient masking soundscapes. It is not a medical device, does not measure EEG activity, and makes no diagnostic or therapeutic claims.
        </p>
      </div>

      {/* Framer Motion Accordion Sections */}
      <section className="ios-card-grouped">
        {SCIENCE_SECTIONS.map((sec, idx) => {
          const isOpen = openId === sec.id;
          return (
            <React.Fragment key={sec.id}>
              {idx > 0 && <div className="ios-separator ml-4" />}
              <motion.div layout transition={{ type: 'spring', stiffness: 250, damping: 25 }}>
                <motion.button
                  type="button"
                  whileTap={IOS_TAP_GESTURE}
                  transition={IOS_SPRING_RELEASE}
                  onClick={() => {
                    triggerHaptic(10);
                    setOpenId(isOpen ? '' : sec.id);
                  }}
                  className={`flex w-full min-h-[54px] items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer rounded-[12px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--env-accent-primary)] theme-morph ${isOpen ? 'selected-glass-tint' : 'hover:bg-white/[0.04]'}`}
                >
                  <div className="min-w-0">
                    <div className="ios-caption text-[var(--env-accent-primary)] font-semibold theme-morph">
                      {sec.evidenceLevel}
                    </div>
                    <div className="ios-headline text-white mt-0.5">{sec.title}</div>
                  </div>
                  <motion.span
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 22 }}
                    className="text-white/55 shrink-0"
                  >
                    <ChevronDown className="h-5 w-5" />
                  </motion.span>
                </motion.button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="science-panel"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{
                        height: 'auto',
                        opacity: 1,
                        transition: {
                          height: { type: 'spring', stiffness: 250, damping: 25 },
                          opacity: { duration: 0.22, delay: 0.1 },
                        },
                      }}
                      exit={{
                        height: 0,
                        opacity: 0,
                        transition: {
                          height: { type: 'spring', stiffness: 280, damping: 28 },
                          opacity: { duration: 0.12 },
                        },
                      }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 space-y-2.5 border-t border-white/10 pt-3">
                        <p className="ios-subhead font-medium text-white/85">{sec.summary}</p>
                        <ul className="space-y-2">
                          {sec.details.map((d, i) => (
                            <li
                              key={i}
                              className="ios-subhead text-white/70 pl-3 border-l-2 border-[var(--env-accent-primary)]/45 theme-morph"
                            >
                              {d}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </React.Fragment>
          );
        })}
      </section>

      {/* Brainwave Frequency Reference */}
      <section className="space-y-2">
        <h2 className="ios-caption uppercase tracking-wider text-white/55 px-1">EEG Frequency Bands</h2>
        <div className="ios-card-grouped">
          {BRAINWAVE_BANDS.map((b, idx) => (
            <React.Fragment key={b.id}>
              {idx > 0 && <div className="ios-separator ml-4" />}
              <div className="px-4 py-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="ios-headline text-white">{b.name}</span>
                  <span className="font-mono-ios ios-caption font-semibold text-white/85">
                    {b.rangeLabel}
                  </span>
                </div>
                <p className="ios-subhead text-white/68">{b.educationalNote}</p>
              </div>
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* Additional Rhythms */}
      <section className="space-y-2">
        <h2 className="ios-caption uppercase tracking-wider text-white/55 px-1">Specialized Cortical Rhythms</h2>
        <div className="ios-card-grouped">
          {ADDITIONAL_EEG_RHYTHMS.map((r, idx) => (
            <React.Fragment key={r.name}>
              {idx > 0 && <div className="ios-separator ml-4" />}
              <div className="px-4 py-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="ios-headline text-white">{r.name}</span>
                  <span className="font-mono-ios ios-caption text-white/65">{r.range} · {r.region}</span>
                </div>
                <p className="ios-subhead text-white/68">{r.description}</p>
              </div>
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* Peer-Reviewed Citations */}
      <section className="space-y-2">
        <h2 className="ios-caption uppercase tracking-wider text-white/55 px-1">Literature References</h2>
        <div className="ios-card-grouped">
          {SCIENCE_REFERENCES.map((ref, idx) => (
            <React.Fragment key={ref.title}>
              {idx > 0 && <div className="ios-separator ml-4" />}
              <div className="px-4 py-3.5 space-y-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="ios-headline text-white">{ref.title}</div>
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-[9px] bg-[var(--ios-bg-tertiary)] px-3 text-white/90 hover:text-white ios-caption font-semibold shrink-0 specular-sheen"
                  >
                    <span>DOI</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
                <div className="ios-caption text-white/55">
                  {ref.authors} · {ref.journal} ({ref.year})
                </div>
                <p className="ios-caption text-white/68">{ref.note}</p>
              </div>
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* Asset & Synthesis Provenance */}
      <section className="space-y-2">
        <h2 className="ios-caption uppercase tracking-wider text-white/55 px-1">Audio & Asset Provenance</h2>
        <div className="ios-card-grouped">
          {ASSET_LICENSE_REGISTER.map((item, idx) => (
            <React.Fragment key={item.asset}>
              {idx > 0 && <div className="ios-separator ml-4" />}
              <div className="px-4 py-3 space-y-0.5">
                <div className="ios-headline text-white">{item.asset}</div>
                <div className="ios-caption text-white/68">{item.origin}</div>
                <div className="ios-caption text-white/50">{item.license}</div>
              </div>
            </React.Fragment>
          ))}
        </div>
      </section>
    </div>
  );
};
