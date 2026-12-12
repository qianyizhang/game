export interface Tone {
  from: number;
  to: number;
  seconds: number;
  shape: OscillatorType;
  gain: number;
  delay: number;
}
export const tone = (
  from: number,
  to: number,
  seconds: number,
  shape: OscillatorType,
  gain: number,
  delay = 0,
): Tone => ({ from, to, seconds, shape, gain, delay });
export interface Voice {
  stop(): void;
}

/** Same envelopes serve live audio and offline auditions; the caller owns the output bus. */
export function scheduleTones(
  context: BaseAudioContext,
  destination: AudioNode,
  profile: readonly Tone[],
  when: number,
  ended: () => void = () => {},
): Voice {
  const nodes: { oscillator: OscillatorNode; gain: GainNode }[] = [];
  let finished = false,
    remaining = profile.length;
  const finish = () => {
    if (finished) return;
    finished = true;
    for (const node of nodes) {
      node.oscillator.disconnect();
      node.gain.disconnect();
    }
    ended();
  };
  const base = Math.max(context.currentTime, when);
  for (const spec of profile) {
    const start = base + spec.delay;
    const oscillator = context.createOscillator(),
      gain = context.createGain();
    nodes.push({ oscillator, gain });
    oscillator.type = spec.shape;
    oscillator.frequency.setValueAtTime(spec.from, start);
    oscillator.frequency.exponentialRampToValueAtTime(spec.to, start + spec.seconds);
    // A short attack avoids the discontinuity of starting an oscillator at full volume.
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(spec.gain, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + spec.seconds);
    gain.gain.setValueAtTime(0, start + spec.seconds + 0.005);
    oscillator.connect(gain);
    gain.connect(destination);
    oscillator.onended = () => {
      if (--remaining === 0) finish();
    };
    oscillator.start(start);
    oscillator.stop(start + spec.seconds + 0.01);
  }
  return {
    stop() {
      if (finished) return;
      for (const node of nodes) node.oscillator.stop(context.currentTime);
      finish();
    },
  };
}
