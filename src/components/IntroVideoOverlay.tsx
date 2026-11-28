import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Film, Play, Upload } from 'lucide-react';
import { loadLocalIntroVideoBlob, saveLocalIntroVideo } from '../services/introVideoStorage';

interface IntroVideoOverlayProps {
  onComplete: () => void;
}

const BUNDLED_INTRO_PATHS = ['/assets/meridian-intro.mp4', '/assets/intro.mp4'];

export const IntroVideoOverlay: React.FC<IntroVideoOverlayProps> = ({ onComplete }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const finishedRef = useRef(false);

  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [sourceChecked, setSourceChecked] = useState(false);
  const [needsManualPlay, setNeedsManualPlay] = useState(false);
  const [videoMissing, setVideoMissing] = useState(false);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const v = videoRef.current;
    if (v) v.pause();
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    let cancelled = false;

    const resolveSource = async () => {
      try {
        const storedBlob = await loadLocalIntroVideoBlob();
        if (cancelled) return;
        if (storedBlob && storedBlob.size > 0) {
          const url = URL.createObjectURL(storedBlob);
          objectUrlRef.current = url;
          setVideoSrc(url);
          setSourceChecked(true);
          return;
        }

        for (const candidate of BUNDLED_INTRO_PATHS) {
          try {
            const res = await fetch(candidate, { method: 'HEAD' });
            const ct = (res.headers.get('content-type') || '').toLowerCase();
            if (res.ok && (ct.startsWith('video/') || ct.includes('octet-stream'))) {
              if (cancelled) return;
              setVideoSrc(candidate);
              setSourceChecked(true);
              return;
            }
          } catch {
            // Try next candidate
          }
        }

        if (!cancelled) {
          setSourceChecked(true);
          setVideoMissing(true);
        }
      } catch {
        if (!cancelled) {
          setSourceChecked(true);
          setVideoMissing(true);
        }
      }
    };

    resolveSource();

    return () => {
      cancelled = true;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  // Play complete full-duration intro video cleanly with zero overlay buttons/options
  useEffect(() => {
    if (!videoSrc || !videoRef.current) return;
    const video = videoRef.current;
    let mounted = true;

    const startPlayback = async () => {
      try {
        video.muted = false;
        await video.play();
        if (mounted) setNeedsManualPlay(false);
      } catch {
        try {
          video.muted = true;
          await video.play();
          if (mounted) setNeedsManualPlay(false);
        } catch {
          if (mounted) setNeedsManualPlay(true);
        }
      }
    };

    startPlayback();
    return () => {
      mounted = false;
    };
  }, [videoSrc]);

  const handleUploadLocalVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await saveLocalIntroVideo(file);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      const url = URL.createObjectURL(file);
      objectUrlRef.current = url;
      setVideoMissing(false);
      setVideoSrc(url);
    } catch {
      finishIntro();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
      {videoSrc && !videoMissing ? (
        <video
          key={videoSrc}
          ref={videoRef}
          src={videoSrc}
          playsInline
          preload="auto"
          onEnded={finishIntro}
          onError={() => setVideoMissing(true)}
          className="w-full h-full object-contain bg-black"
        />
      ) : null}

      {videoSrc && !videoMissing && needsManualPlay && (
        <button
          type="button"
          onClick={() => {
            const v = videoRef.current;
            if (!v) return;
            v.muted = false;
            v.play()
              .then(() => setNeedsManualPlay(false))
              .catch(() => {
                v.muted = true;
                v.play().then(() => setNeedsManualPlay(false)).catch(finishIntro);
              });
          }}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm flex items-center gap-2.5 shadow-xl"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>Play Intro Video</span>
        </button>
      )}

      {sourceChecked && videoMissing && (
        <div className="max-w-md w-full mx-4 bg-[#0b0f17] border border-white/15 rounded-2xl p-6 space-y-4 shadow-2xl text-center">
          <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center mx-auto">
            <Film className="w-6 h-6 text-amber-400" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display font-bold text-xl text-slate-100">
              MERIDIAN: OPEN HORIZON
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Attach your 47-second intro video file once to store it locally and play automatically before every Offline & Online launch, or enter Meridian City right away.
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>Load 47s Intro Video (.mp4)</span>
            </button>
            <button
              type="button"
              onClick={finishIntro}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs sm:text-sm transition-colors"
            >
              Start Game Now
            </button>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/*"
        onChange={handleUploadLocalVideo}
        className="hidden"
      />
    </div>
  );
};
