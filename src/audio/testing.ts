// For tests only.

/** Just enough of an AudioContext to follow what the player asks of it. */
export function fakeContext() {
  const log: string[] = [];
  const param = (name: string) => ({
    value: 1,
    setValueAtTime: (v: number, t: number) => log.push(`${name} set ${v}@${t}`),
    linearRampToValueAtTime: (v: number, t: number) => log.push(`${name} ramp ${v}@${t}`),
    cancelScheduledValues: () => {},
    setTargetAtTime: (v: number, t: number) => log.push(`${name} target ${v.toFixed(4)}@${t}`),
  });
  let gains = 0;
  const ctx = {
    state: 'running' as AudioContextState,
    currentTime: 0,
    destination: {},
    resume: async () => {
      ctx.state = 'running';
      log.push('resume');
    },
    suspend: async () => {
      ctx.state = 'suspended';
      log.push('suspend');
    },
    createGain: () => ({ gain: param(`gain${gains++}`), connect: () => {} }),
    createDynamicsCompressor: () => {
      log.push('limiter');
      const v = () => ({ value: 0 });
      return { threshold: v(), knee: v(), ratio: v(), attack: v(), release: v(), connect: () => {} };
    },
    createBuffer: (_ch: number, length: number, rate: number) => ({ length, sampleRate: rate, copyToChannel: () => {} }),
    createBufferSource: () => {
      const s = { buffer: null as unknown, loop: false, playbackRate: { value: 1 }, connect: () => {}, start: (at?: number, offset?: number) => log.push(at === undefined ? `start loop=${s.loop}` : `start loop=${s.loop} at ${at} offset ${Math.round(offset ?? 0)}`), stop: (t: number) => log.push(`stop@${t}`) };
      return s;
    },
  };
  return { ctx, log };
}
