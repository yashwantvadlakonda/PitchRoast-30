import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import {
  CheckCircle2,
  Flame,
  Loader2,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  Upload,
  Volume2,
  AlertCircle,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import { createDemoWavBlob, DEMO_PRESETS } from "../lib/demoAudio";
import { formatBytes, formatDuration } from "../lib/format";

const MAX_RECORD_SECONDS = 30;
const RING_RADIUS = 44;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

type AudioSourceKind = "mic" | "upload" | "demo";

interface SelectedAudio {
  blob: Blob;
  url: string;
  name: string;
  kind: AudioSourceKind;
  durationSec?: number;
}

interface StudioCardProps {
  isConfigured: boolean;
}

function pickSupportedMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return undefined;
}

export function StudioCard({ isConfigured }: StudioCardProps) {
  const generateUploadUrl = useMutation(api.pitches.generateUploadUrl);
  const submitPitch = useMutation(api.pitches.submitPitch);

  const [founderName, setFounderName] = useState("");
  const [startupName, setStartupName] = useState("");
  const [tagline, setTagline] = useState("");

  const [isRecording, setIsRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(MAX_RECORD_SECONDS);
  const [audioLevel, setAudioLevel] = useState(0);
  const [selectedAudio, setSelectedAudio] = useState<SelectedAudio | null>(null);
  const [demoHint, setDemoHint] = useState<string | null>(null);
  const [demoIndex, setDemoIndex] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStage, setSubmitStage] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const recordStartedAtRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const selectedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    selectedUrlRef.current = selectedAudio?.url ?? null;
  }, [selectedAudio]);

  const clearTimerAndMeter = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      clearTimerAndMeter();
      if (selectedUrlRef.current) {
        URL.revokeObjectURL(selectedUrlRef.current);
      }
    };
  }, [clearTimerAndMeter]);

  const replaceAudio = useCallback((next: SelectedAudio | null) => {
    setSelectedAudio((prev) => {
      if (prev?.url) {
        URL.revokeObjectURL(prev.url);
      }
      return next;
    });
  }, []);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setIsRecording(false);
  }, []);

  const startRecording = useCallback(async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDemoHint(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(
        "Your browser doesn't support mic recording here. Use Upload Audio or Demo Sample instead.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      recordStartedAtRef.current = Date.now();
      setSecondsLeft(MAX_RECORD_SECONDS);
      setIsRecording(true);
      replaceAudio(null);

      // Live audio level meter via Web Audio API
      try {
        const AudioContextCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const audioCtx = new AudioContextCtor();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateLevel = () => {
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          setAudioLevel(Math.min(1, avg / 95));
          rafRef.current = window.requestAnimationFrame(updateLevel);
        };
        rafRef.current = window.requestAnimationFrame(updateLevel);
      } catch {
        // Non-fatal: recording still works without the visualizer
      }

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const elapsedSec = Math.max(
          1,
          Math.min(
            MAX_RECORD_SECONDS,
            Math.round((Date.now() - recordStartedAtRef.current) / 1000),
          ),
        );
        const finalType = recorder.mimeType || mimeType || "audio/webm";
        const ext = finalType.includes("mp4")
          ? "m4a"
          : finalType.includes("ogg")
            ? "ogg"
            : "webm";
        const blob = new Blob(chunksRef.current, { type: finalType });
        const url = URL.createObjectURL(blob);

        clearTimerAndMeter();
        replaceAudio({
          blob,
          url,
          name: `pitch-${elapsedSec}s.${ext}`,
          kind: "mic",
          durationSec: elapsedSec,
        });
      };

      recorder.start(200);

      timerRef.current = window.setInterval(() => {
        const elapsed = (Date.now() - recordStartedAtRef.current) / 1000;
        const remaining = Math.max(0, MAX_RECORD_SECONDS - elapsed);
        setSecondsLeft(remaining);
        if (remaining <= 0) {
          stopRecording();
        }
      }, 100);
    } catch (err) {
      clearTimerAndMeter();
      setIsRecording(false);
      setErrorMsg(
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow mic access, upload a clip, or try Demo Sample."
          : "Could not access microphone. Try uploading an MP3/WAV/WebM file or using Demo Sample.",
      );
    }
  }, [clearTimerAndMeter, replaceAudio, stopRecording]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDemoHint(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      setErrorMsg("Audio file must be under 25 MB.");
      event.target.value = "";
      return;
    }

    const url = URL.createObjectURL(file);
    replaceAudio({
      blob: file,
      url,
      name: file.name,
      kind: "upload",
    });
    event.target.value = "";
  };

  const handleLoadDemo = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (isRecording) {
      stopRecording();
    }

    const preset = DEMO_PRESETS[demoIndex % DEMO_PRESETS.length];
    setDemoIndex((prev) => prev + 1);
    setFounderName(preset.founderName);
    setStartupName(preset.startupName);
    setTagline(preset.tagline);
    setDemoHint(preset.scriptHint);

    const blob = createDemoWavBlob(6);
    const url = URL.createObjectURL(blob);
    replaceAudio({
      blob,
      url,
      name: `${preset.startupName.toLowerCase()}-demo.wav`,
      kind: "demo",
      durationSec: 6,
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isConfigured) {
      setErrorMsg(
        "Configure VITE_CONVEX_URL in .env.local and run `npx convex dev` before dropping a pitch.",
      );
      return;
    }
    if (!founderName.trim() || !startupName.trim() || !tagline.trim()) {
      setErrorMsg("Fill in your Founder Name, Startup Name, and 1-line Tagline.");
      return;
    }
    if (!selectedAudio) {
      setErrorMsg("Record a 30-second pitch, upload an audio file, or load the Demo Sample.");
      return;
    }
    if (isRecording) {
      setErrorMsg("Stop recording before submitting your pitch.");
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmitStage("Requesting upload slot...");
      const uploadUrl = await generateUploadUrl({});

      setSubmitStage("Uploading audio to Convex Storage...");
      const uploadRes = await fetch(uploadUrl, {
        method: "POST",
        headers: {
          "Content-Type": selectedAudio.blob.type || "application/octet-stream",
        },
        body: selectedAudio.blob,
      });

      if (!uploadRes.ok) {
        throw new Error(`Audio upload failed (${uploadRes.status}).`);
      }

      const { storageId } = (await uploadRes.json()) as { storageId: string };

      setSubmitStage("Dropping into the arena...");
      await submitPitch({
        founderName: founderName.trim(),
        startupName: startupName.trim(),
        tagline: tagline.trim(),
        storageId: storageId as Parameters<typeof submitPitch>[0]["storageId"],
      });

      setFounderName("");
      setStartupName("");
      setTagline("");
      setDemoHint(null);
      replaceAudio(null);
      setSecondsLeft(MAX_RECORD_SECONDS);
      setSuccessMsg("Pitch is live in the arena! AssemblyAI is roasting it now.");
      window.setTimeout(() => setSuccessMsg(null), 4500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to submit pitch. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
      setSubmitStage("");
    }
  };

  const progress = (MAX_RECORD_SECONDS - secondsLeft) / MAX_RECORD_SECONDS;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);
  const canSubmit =
    !isSubmitting &&
    !isRecording &&
    founderName.trim().length > 0 &&
    startupName.trim().length > 0 &&
    tagline.trim().length > 0 &&
    selectedAudio !== null;

  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-arena-900/90 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.55)] backdrop-blur-sm sm:p-7">
      {/* Subtle top glow border */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ember-500/60 to-transparent" />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-ember-400">
            <Mic className="h-3.5 w-3.5" />
            Pitch Studio
          </span>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
            Step up to the 30-second mic
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Record live, upload an audio clip, or test with the demo sample.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadDemo}
          disabled={isSubmitting}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 transition hover:border-amber-400/50 hover:bg-amber-500/20 disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Demo Sample
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left: Metadata inputs */}
        <div className="space-y-4 lg:col-span-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="founderName"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Founder Name
              </label>
              <input
                id="founderName"
                type="text"
                maxLength={60}
                value={founderName}
                onChange={(e) => setFounderName(e.target.value)}
                placeholder="Maya Lin"
                className="w-full rounded-xl border border-white/[0.09] bg-arena-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-ember-500/70 focus:ring-2 focus:ring-ember-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="startupName"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Startup Name
              </label>
              <input
                id="startupName"
                type="text"
                maxLength={60}
                value={startupName}
                onChange={(e) => setStartupName(e.target.value)}
                placeholder="StackPulse"
                className="w-full rounded-xl border border-white/[0.09] bg-arena-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-ember-500/70 focus:ring-2 focus:ring-ember-500/20"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="tagline"
                className="text-xs font-medium text-slate-300"
              >
                1-Line Tagline
              </label>
              <span className="font-mono text-[11px] text-slate-500">
                {tagline.length}/120
              </span>
            </div>
            <input
              id="tagline"
              type="text"
              maxLength={120}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="AI root-cause triage that turns 3am pager chaos into one Slack card."
              className="w-full rounded-xl border border-white/[0.09] bg-arena-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-ember-500/70 focus:ring-2 focus:ring-ember-500/20"
            />
          </div>

          {/* Submit button & status alerts */}
          <div className="pt-1">
            <button
              type="submit"
              disabled={!canSubmit}
              className="group relative flex w-full items-center justify-center gap-2.5 overflow-hidden rounded-xl bg-gradient-to-r from-ember-500 via-orange-500 to-rose-600 px-5 py-3 text-sm font-bold text-white shadow-[0_10px_30px_rgba(249,115,22,0.3)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{submitStage || "Submitting..."}</span>
                </>
              ) : (
                <>
                  <Flame className="h-4 w-4 transition-transform group-hover:scale-110" />
                  <span>Drop Pitch Into Arena</span>
                </>
              )}
            </button>

            {errorMsg && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: 30s Mic Recorder + Upload fallback */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-arena-950/75 p-4 sm:p-5 lg:col-span-6">
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            {/* Circular 30s Countdown Ring + Mic Button */}
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg
                className="h-28 w-28 -rotate-90"
                viewBox="0 0 100 100"
                aria-hidden="true"
              >
                <circle
                  cx="50"
                  cy="50"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="5"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={RING_RADIUS}
                  fill="none"
                  stroke={
                    isRecording
                      ? secondsLeft <= 6
                        ? "#f43f5e"
                        : "#f97316"
                      : selectedAudio
                        ? "#10b981"
                        : "rgba(255,255,255,0.12)"
                  }
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={isRecording ? strokeDashoffset : selectedAudio ? 0 : RING_CIRCUMFERENCE}
                  className="transition-[stroke-dashoffset,stroke] duration-100"
                />
              </svg>

              <button
                type="button"
                onClick={isRecording ? stopRecording : startRecording}
                disabled={isSubmitting}
                aria-label={isRecording ? "Stop recording" : "Start 30 second recording"}
                className={`absolute flex h-20 w-20 flex-col items-center justify-center rounded-full transition active:scale-95 ${
                  isRecording
                    ? "bg-rose-600 text-white shadow-[0_0_30px_rgba(244,63,94,0.5)] hover:bg-rose-500"
                    : "bg-gradient-to-br from-arena-800 to-arena-850 text-white border border-white/10 hover:border-ember-500/50 hover:text-ember-300"
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="h-5 w-5 fill-current" />
                    <span className="mt-1 font-mono text-xs font-bold">
                      {Math.ceil(secondsLeft)}s
                    </span>
                  </>
                ) : (
                  <>
                    <Mic className="h-6 w-6 text-ember-400" />
                    <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                      Record
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Recorder controls & live level meter */}
            <div className="flex flex-1 flex-col items-center text-center sm:items-start sm:text-left">
              {isRecording ? (
                <>
                  <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
                    <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
                    Recording live — auto-stops at 0s
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-400">
                    {formatDuration(MAX_RECORD_SECONDS - secondsLeft)} / 0:30
                  </p>
                  {/* Live waveform bar */}
                  <div className="mt-3 flex h-7 w-full max-w-[240px] items-end gap-1">
                    {Array.from({ length: 18 }).map((_, idx) => {
                      const wave = Math.abs(Math.sin(idx * 0.75 + secondsLeft * 6));
                      const heightPct = Math.max(
                        15,
                        Math.min(100, (audioLevel * 120 + 18) * (0.45 + 0.55 * wave)),
                      );
                      return (
                        <div
                          key={idx}
                          className="flex-1 rounded-full bg-gradient-to-t from-ember-500 to-rose-400 transition-all duration-75"
                          style={{ height: `${heightPct}%` }}
                        />
                      );
                    })}
                  </div>
                </>
              ) : selectedAudio ? (
                <>
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                    <Volume2 className="h-4 w-4 shrink-0" />
                    <span className="truncate max-w-[210px]">{selectedAudio.name}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {selectedAudio.kind === "mic"
                      ? "Mic recording"
                      : selectedAudio.kind === "demo"
                        ? "Demo sample WAV"
                        : "Uploaded clip"}{" "}
                    • {formatBytes(selectedAudio.blob.size)}
                    {selectedAudio.durationSec ? ` • ${selectedAudio.durationSec}s` : ""}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      replaceAudio(null);
                      setDemoHint(null);
                      setSecondsLeft(MAX_RECORD_SECONDS);
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Clear &amp; try again
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-slate-100">
                    Hit record for a 30s take
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Ideal pace is{" "}
                    <span className="font-mono text-emerald-300">125–165 WPM</span>.
                    Watch out for <span className="text-rose-300">um</span>,{" "}
                    <span className="text-rose-300">uh</span>, and{" "}
                    <span className="text-rose-300">like</span>.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Preview player or upload bar */}
          <div className="mt-4 space-y-2.5 border-t border-white/[0.06] pt-3.5">
            {selectedAudio && (
              <audio
                controls
                src={selectedAudio.url}
                className="h-9 w-full rounded-lg"
              />
            )}

            {demoHint && (
              <p className="rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-2.5 py-1.5 text-[11px] leading-snug text-amber-200/90">
                {demoHint}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/webm,audio/ogg,.mp3,.wav,.m4a,.webm"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isRecording || isSubmitting}
                className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-arena-850 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:bg-arena-800 disabled:opacity-45"
              >
                <Upload className="h-3.5 w-3.5 text-slate-400" />
                Upload Audio File
              </button>
              <span className="text-[11px] text-slate-500">
                MP3, WAV, M4A, or WebM (max 25 MB)
              </span>
            </div>
          </div>
        </div>
      </form>
    </section>
  );
}
