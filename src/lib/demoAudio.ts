export interface DemoPreset {
  founderName: string;
  startupName: string;
  tagline: string;
  scriptHint: string;
}

export const DEMO_PRESETS: DemoPreset[] = [
  {
    founderName: "Maya Lin",
    startupName: "StackPulse",
    tagline: "AI root-cause triage that turns 3am pager chaos into one Slack card.",
    scriptHint:
      "Tip: Record this or upload any voice clip for full AssemblyAI transcription, filler detection, and key phrase extraction.",
  },
  {
    founderName: "Devon Patel",
    startupName: "FreightLoop",
    tagline: "Real-time dock scheduling that cuts cold-chain trucking wait times by 40%.",
    scriptHint:
      "Tip: The generated sample WAV verifies Convex Storage upload + player flow immediately; use a mic or MP3/WAV voice clip for live speech scoring.",
  },
  {
    founderName: "Sofia Reyes",
    startupName: "AuditPilot",
    tagline: "Continuous SOC 2 evidence collection directly from GitHub and AWS.",
    scriptHint:
      "Tip: Record your own 30-second pitch to see filler words highlighted in red and your real WPM score.",
  },
];

/**
 * Generates a valid, compact 6-second mono 16kHz PCM WAV blob in the browser
 * so anyone without a microphone can still test the full Convex File Storage
 * upload, playback, and AssemblyAI pipeline end-to-end.
 */
export function createDemoWavBlob(durationSec = 6): Blob {
  const sampleRate = 16000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const numSamples = sampleRate * durationSec;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF header
  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");

  // fmt chunk
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // data chunk
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  // Subtle warm studio chime chord so the clip is unmistakably playable
  const chordFreqs = [220, 277.18, 329.63, 440];
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const envelope =
      Math.min(1, t / 0.12) *
      Math.exp(-t * 0.45) *
      Math.min(1, (durationSec - t) / 0.25);

    let sample = 0;
    for (let c = 0; c < chordFreqs.length; c++) {
      const pulse = 0.75 + 0.25 * Math.sin(2 * Math.PI * (1.2 + c * 0.35) * t);
      sample += Math.sin(2 * Math.PI * chordFreqs[c] * t) * pulse;
    }
    sample = (sample / chordFreqs.length) * envelope * 0.28;
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, clamped * 0x7fff, true);
  }

  return new Blob([buffer], { type: "audio/wav" });
}
