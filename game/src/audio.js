const pentatonic = [0, 2, 4, 7, 9];
const pitch = (root, step) => root * 2 ** ((12 * Math.floor(step / 5) + pentatonic[step % 5]) / 12);

// Each voice defines frequency, length, waveform, volume, delay, and optional end pitch.
const cues = {
  step: [[195, .046, 'triangle', .09, 0, 125]],
  beat: beat => [[pitch(196, Math.max(0, Math.min(11, beat - 1))), .16, 'sine', .12]],
  impact: [[174, .11, 'triangle', .19, 0, 58], [643, .049, 'square', .04, 0, 270]],
  crash: [[147, .64, 'triangle', .21], [323, .51, 'sine', .16], [773, .28, 'sine', .12], [1109, .16, 'triangle', .04]],
  intercept: [[880, .19, 'sine', .14], [1320, .20, 'sine', .10, .038]],
  clockout: [[71, .75, 'triangle', .23, 0, 49], [175, .48, 'sine', .12], [401, .25, 'sine', .06]],
  brazier: [[1020, .13, 'triangle', .10, 0, 160], [1830, .09, 'square', .06, .02, 490], [480, .155, 'triangle', .07, .045, 111]],
  guard: [[622, .07, 'triangle', .13], [870, .12, 'sine', .05, .03]],
  break: [[335, .085, 'square', .07, 0, 72], [780, .036, 'triangle', .08, .018, 210]],
  victory: [[294, .30, 'sine', .12], [392, .32, 'triangle', .11, .105], [494, .31, 'sine', .10, .21],
    [587, .59, 'triangle', .15, .32], [784, .42, 'sine', .07, .32]],
};

export function createAudio() {
  let context;
  let muted = false;

  function unlock() {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio) return;
    try { context ??= new Audio(); } catch { return; }
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function play(name, parameter = 1) {
    if (muted || context?.state !== 'running') return;
    const cue = cues[name];
    if (!cue) return;
    const voices = typeof cue === 'function' ? cue(parameter) : cue;
    for (const [hz, seconds, waveform, volume, delay = 0, endHz = hz] of voices) {
      const start = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = waveform;
      oscillator.frequency.setValueAtTime(hz, start);
      oscillator.frequency.exponentialRampToValueAtTime(endHz, start + seconds);
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + .008);
      gain.gain.exponentialRampToValueAtTime(.0001, start + seconds);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + seconds + .012);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    }
  }

  return { play, unlock, toggleMute: () => (muted = !muted), get muted() { return muted; } };
}
