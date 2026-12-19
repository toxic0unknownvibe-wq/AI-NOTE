import React, {useEffect, useRef, useState} from 'react';
import {motion} from 'framer-motion';
import {
  FilePlus2,
  Loader2,
  Mic,
  Plus,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {apiTranscribeAudio} from '../lib/api';

interface VoiceNotePanelProps {
  onSaveAsNote: (title: string, content: string) => void;
  onAppendToActive?: (text: string) => void;
  hasActiveNote: boolean;
}

export const VoiceNotePanel: React.FC<VoiceNotePanelProps> = ({
  onSaveAsNote,
  onAppendToActive,
  hasActiveNote,
}) => {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(Array(20).fill(10));
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [language, setLanguage] = useState<'auto' | 'en' | 'ta'>('auto');
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      stopAllMedia();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopAllMedia = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  const startRecording = async () => {
    setError('');
    setTranscript('');
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setAudioBlob(null);
    setSeconds(0);
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      streamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, {mimeType: preferredMime})
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, {type: mime});
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stopAllMedia();
      };

      // Live visualizer via AnalyserNode
      const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const updateLevels = () => {
        analyser.getByteFrequencyData(data);
        const bars: number[] = [];
        for (let i = 0; i < 20; i++) {
          const val = data[i % data.length] || 0;
          bars.push(Math.max(10, Math.round((val / 255) * 100)));
        }
        setLevels(bars);
        rafRef.current = requestAnimationFrame(updateLevels);
      };
      updateLevels();

      recorder.start(200);
      mediaRecorderRef.current = recorder;
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Microphone permission is required to record voice notes.');
      stopAllMedia();
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
    setLevels(Array(20).fill(10));
  };

  const transcribe = async () => {
    if (!audioBlob) return;
    setTranscribing(true);
    setError('');
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = typeof reader.result === 'string' ? reader.result : '';
          resolve(res.split(',')[1] || '');
        };
        reader.onerror = () => reject(new Error('Could not read audio recording.'));
        reader.readAsDataURL(audioBlob);
      });

      const res = await apiTranscribeAudio({
        audioBase64: base64,
        mimeType: audioBlob.type || 'audio/webm',
        language,
      });
      setTranscript(res.transcript);
      if (!title) {
        const snippet = res.transcript.split(/\s+/).slice(0, 6).join(' ');
        setTitle(`Voice Note: ${snippet}${res.transcript.split(/\s+/).length > 6 ? '…' : ''}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setTranscribing(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const reset = () => {
    stopAllMedia();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioBlob(null);
    setTranscript('');
    setTitle('');
    setSeconds(0);
    setError('');
  };

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-6">
      <div className="rounded-3xl border border-rose-200/80 dark:border-rose-900/60 bg-gradient-to-br from-rose-50/90 via-white to-orange-50/60 dark:from-rose-950/35 dark:via-[#131A2E] dark:to-orange-950/20 p-6 sm:p-8 flex flex-col items-center text-center shadow-sm">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 mb-6">
          {(
            [
              {id: 'auto', label: 'Auto'},
              {id: 'en', label: 'English'},
              {id: 'ta', label: 'தமிழ்'},
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={recording}
              onClick={() => setLanguage(opt.id)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 ${
                language === opt.id
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Live Waveform Bars */}
        <div className="h-16 flex items-center justify-center gap-1.5 mb-5" aria-hidden="true">
          {levels.map((lvl, idx) => (
            <motion.span
              key={idx}
              animate={{
                height: recording ? `${Math.max(8, Math.round(lvl * 0.56))}px` : '8px',
                opacity: recording ? 0.95 : 0.35,
              }}
              transition={{duration: 0.12}}
              className={`w-1.5 rounded-full ${
                recording
                  ? 'bg-gradient-to-t from-rose-600 to-orange-400'
                  : 'bg-rose-400 dark:bg-rose-500'
              }`}
            />
          ))}
        </div>

        <p className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white mb-5">
          {formatTimer(seconds)}
        </p>

        <button
          type="button"
          onClick={() => (recording ? stopRecording() : void startRecording())}
          aria-label={recording ? 'Stop recording' : 'Start voice recording'}
          className={`w-20 h-20 rounded-full flex items-center justify-center text-white shadow-lg transition-transform active:scale-95 cursor-pointer ${
            recording
              ? 'bg-slate-900 dark:bg-white dark:text-slate-900 ring-8 ring-rose-500/25'
              : 'bg-gradient-to-br from-rose-500 to-orange-500 hover:brightness-105 ring-8 ring-rose-500/15'
          }`}
        >
          {recording ? <Square className="w-7 h-7 fill-current" /> : <Mic className="w-8 h-8" />}
        </button>

        <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
          {recording
            ? 'Listening... tap to stop recording.'
            : 'Tap the microphone to record in English or Tamil.'}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {audioUrl && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2E] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Volume2 className="w-4 h-4 text-rose-500" />
              <span>Recording Preview</span>
            </div>
            <button
              type="button"
              onClick={reset}
              className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Discard</span>
            </button>
          </div>

          <audio controls src={audioUrl} className="w-full h-10" />

          <button
            type="button"
            disabled={transcribing}
            onClick={() => void transcribe()}
            className="w-full min-h-[46px] rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            {transcribing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Transcribing with Gemini...</span>
              </>
            ) : (
              <span>Transcribe Voice Note</span>
            )}
          </button>
        </div>
      )}

      {transcript && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2E] p-5 flex flex-col gap-4">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Voice note title..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={5}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500 resize-y"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onSaveAsNote(title.trim() || 'Voice Note', transcript.trim());
                reset();
              }}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Save as Note</span>
            </button>
            {hasActiveNote && onAppendToActive && (
              <button
                type="button"
                onClick={() => {
                  onAppendToActive(transcript.trim());
                  reset();
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Append to Current</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
