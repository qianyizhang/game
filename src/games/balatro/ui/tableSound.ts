import { useEffect, useRef, useState } from 'react';
import { scheduleTones, tone, type Tone, type Voice } from '../../../shared/tones';
import type { Command, RunState, ScoreStep } from '../domain/types';

const preference = 'card-workshop.blindside.sound';
const note = (pitch: number, delay = 0, length = 0.21, gain = 0.042) =>
  tone(pitch, pitch * 0.996, length, 'sine', gain, delay);
const flick = (pitch: number, delay = 0) => tone(pitch, pitch / 3, 0.055, 'triangle', 0.052, delay);
const coins = [note(988), note(1319, 0.055, 0.23, 0.032)];

function moveTones(action: Command['type']): Tone[] {
  switch (action) {
    case 'startBlind':
      return [flick(465), flick(530, 0.045), flick(610, 0.09), flick(720, 0.135)];
    case 'discard':
    case 'reroll':
      return [flick(520), flick(380, 0.055)];
    case 'buy':
    case 'buyPack':
    case 'buyVoucher':
    case 'sellJoker':
    case 'sellConsumable':
      return coins;
    case 'useConsumable':
    case 'choosePack':
      return [note(523), note(784, 0.05)];
    case 'moveJoker':
    case 'moveCard':
    case 'sortHand':
      return [flick(325)];
    default:
      return [];
  }
}

// Each pitch belongs to the same scale, even at 6× playback speed.
const scale = [262, 330, 392, 440, 523, 659, 784, 880, 784, 659, 523, 440, 392, 330];
export function scoreTones(
  step: ScoreStep,
  previous: ScoreStep | undefined,
  index: number,
  finish?: 'shop' | 'won',
) {
  const pitch = scale[index % scale.length];
  const notes: Tone[] = [];
  if (step.chips !== (previous?.chips ?? 0)) notes.push(flick(780), note(pitch, 0, 0.12));
  if (step.mult !== (previous?.mult ?? 0)) notes.push(note(pitch * 0.75), note(pitch * 1.5, 0.028));
  if (step.cash !== (previous?.cash ?? 0)) notes.push(...coins);
  if (!notes.length) notes.push(flick(160));
  if (finish) notes.push(note(523, 0.09, 0.36), note(659, 0.15, 0.36), note(784, 0.21, 0.45));
  if (finish === 'won') notes.push(note(1047, 0.38, 0.7), note(262, 0.38, 0.8, 0.07));
  return notes;
}

class TableAudio {
  private context?: AudioContext;
  private voices = new Set<Voice>();

  play(notes: Tone[]) {
    if (!notes.length || document.hidden) return;
    try {
      const context = (this.context ??= new AudioContext());
      if (context.state === 'suspended')
        void context.resume().catch(() => this.closeIfCurrent(context));
      // Bound overlapping voices on rapid clicks and fast scoring.
      if (this.voices.size >= 4) this.voices.values().next().value?.stop();
      const voice = scheduleTones(context, context.destination, notes, context.currentTime, () =>
        this.voices.delete(voice),
      );
      this.voices.add(voice);
    } catch {
      // No device or blocked audio must never interrupt play.
      this.close();
    }
  }

  private closeIfCurrent(context: AudioContext) {
    if (this.context === context) this.close();
  }

  close() {
    for (const voice of this.voices) voice.stop();
    this.voices.clear();
    void this.context?.close().catch(() => undefined);
    this.context = undefined;
  }
}

export function useTableSound(atTable: boolean) {
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem(preference) !== 'off';
    } catch {
      return true;
    }
  });
  const [audio] = useState(() => new TableAudio());
  const live = useRef<string | null>(null);
  useEffect(() => {
    if (!atTable) return;
    const silence = () => {
      live.current = null;
      audio.close();
    };
    const onVisibility = () => {
      if (document.hidden) silence();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      silence();
    };
  }, [audio, atTable]);

  return {
    enabled,
    toggle: () => {
      setEnabled(!enabled);
      if (enabled) {
        live.current = null;
        audio.close();
      } else audio.play([note(523)]);
      try {
        localStorage.setItem(preference, enabled ? 'off' : 'on');
      } catch {
        // The current session still honors mute.
      }
    },
    select(selected: boolean) {
      if (enabled) audio.play([flick(selected ? 670 : 380)]);
    },
    accept(command: Command, sequence: string) {
      if (!enabled) return;
      live.current = command.type === 'play' ? sequence : null;
      audio.play(moveTones(command.type));
    },
    advance(sequence: string, run: RunState, index: number | null) {
      // Only the accepted play arms its own sequence. Reloads, seeking and reviews are silent.
      const score = run.lastScore;
      if (index === null || !score || sequence !== live.current) {
        live.current = null;
        return;
      }
      const last = index === score.steps.length - 1;
      const finish = last && (run.phase === 'shop' || run.phase === 'won') ? run.phase : undefined;
      audio.play(scoreTones(score.steps[index], score.steps[index - 1], index, finish));
      if (last) live.current = null;
    },
  };
}
