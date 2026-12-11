import React, { useRef, useState } from 'react';
import { AlertTriangle, Camera, Lock, Mic, MicOff, RefreshCw } from 'lucide-react';
import type {
  ActualStreamInfo,
  CameraCapabilitiesReport,
  CameraSettingsState,
} from '../types/camera';
import { formatDuration } from '../utils/galleryDb';

interface ViewfinderProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  streamReady: boolean;
  isLoading: boolean;
  permissionError: string | null;
  streamInfo: ActualStreamInfo | null;
  capabilities: CameraCapabilitiesReport | null;
  settings: CameraSettingsState;
  isRecording: boolean;
  isPaused: boolean;
  recordingSeconds: number;
  audioLevel: number;
  onRequestCamera: () => void;
  onTapToFocus: (normX: number, normY: number) => void;
}

interface FocusReticle {
  x: number;
  y: number;
  key: number;
}

export const Viewfinder: React.FC<ViewfinderProps> = ({
  videoRef,
  streamReady,
  isLoading,
  permissionError,
  streamInfo,
  capabilities,
  settings,
  isRecording,
  isPaused,
  recordingSeconds,
  audioLevel,
  onRequestCamera,
  onTapToFocus,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [reticle, setReticle] = useState<FocusReticle | null>(null);
  const [warningExpanded, setWarningExpanded] = useState(false);

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!streamReady || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    const normX = Math.min(Math.max(relX / rect.width, 0), 1);
    const normY = Math.min(Math.max(relY / rect.height, 0), 1);

    setReticle({ x: relX, y: relY, key: Date.now() });
    onTapToFocus(normX, normY);
  };

  const shouldMirror =
    settings.facingMode === 'user' && settings.mirrorFrontPreview;

  const hasHardwareWarnings = Boolean(
    streamInfo && (!streamInfo.isTrue1080p || !streamInfo.isTrue30Fps || !streamInfo.isMp4)
  );

  return (
    <div className="relative flex-1 flex items-center justify-center w-full h-full overflow-hidden bg-[#09090B]">
      {/* 9:16 Vertical Optical Viewfinder Frame */}
      <div
        ref={containerRef}
        onClick={handleContainerClick}
        className="relative w-full h-full max-h-full lg:max-w-[440px] lg:aspect-[9/16] lg:h-auto lg:max-h-[calc(100dvh-140px)] lg:rounded-3xl lg:border lg:border-white/10 overflow-hidden bg-black shadow-2xl cursor-crosshair select-none"
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover transition-transform duration-200 ${
            shouldMirror ? '-scale-x-100' : ''
          }`}
        />

        {/* Subtle Top/Bottom Scrims for UI legibility (never recorded) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/65 via-black/25 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 via-black/25 to-transparent"
        />

        {/* Rule of Thirds Grid (visual aid only, never recorded) */}
        {settings.showGrid && streamReady && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/20" />
            <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/20" />
            <div className="absolute top-1/3 left-0 right-0 h-px bg-white/20" />
            <div className="absolute top-2/3 left-0 right-0 h-px bg-white/20" />
          </div>
        )}

        {/* Tap-to-Focus Reticle */}
        {reticle && streamReady && (
          <div
            key={reticle.key}
            aria-hidden="true"
            style={{ left: reticle.x, top: reticle.y }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 border-2 border-amber-400 rounded-xl shadow-[0_0_0_1px_rgba(0,0,0,0.4)] animate-[pulse_0.9s_ease-out_1]"
          >
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            </div>
          </div>
        )}

        {/* Live Recording Timer + Audio Level (visible on screen, NEVER recorded in video file) */}
        {streamReady && (isRecording || settings.focusMode === 'locked') && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 z-10">
            {isRecording && (
              <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-black/75 backdrop-blur-md border border-white/15">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isPaused ? 'bg-amber-400' : 'bg-red-500 animate-pulse'
                  }`}
                />
                <span className="font-mono-tabular text-sm font-semibold tracking-wider text-white">
                  {formatDuration(recordingSeconds)}
                </span>
                {isPaused && (
                  <span className="text-[11px] font-medium text-amber-300">বিরতি</span>
                )}
              </div>
            )}
            {settings.focusMode === 'locked' && (
              <div className="flex items-center gap-1 text-[11px] font-medium text-amber-300 bg-black/70 px-2.5 py-0.5 rounded-md border border-amber-400/30">
                <Lock className="w-3 h-3" />
                <span>AF/AE লক</span>
              </div>
            )}
          </div>
        )}

        {/* Compact Mic Input Meter (bottom-left of viewfinder, visual check only) */}
        {streamReady && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex items-center gap-1.5 px-2 py-1 rounded-md bg-black/55 backdrop-blur-sm">
            {streamInfo?.audioActive ? (
              <>
                <Mic className="w-3.5 h-3.5 text-zinc-200" />
                <div className="w-12 h-1.5 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-transform duration-75 origin-left"
                    style={{
                      transform: `scaleX(${Math.min(1, Math.max(0.06, audioLevel))})`,
                    }}
                  />
                </div>
              </>
            ) : (
              <>
                <MicOff className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-[11px] text-amber-300">অডিও নেই</span>
              </>
            )}
          </div>
        )}

        {/* Real Hardware Support Notice (1080p / 30FPS / MP4 honesty banner) */}
        {streamReady && streamInfo && hasHardwareWarnings && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setWarningExpanded((v) => !v);
            }}
            className="absolute top-14 left-3 right-3 z-20 cursor-pointer rounded-xl bg-amber-950/90 border border-amber-500/40 backdrop-blur-md px-3 py-2 text-amber-100 shadow-lg"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0 text-xs leading-relaxed">
                <p className="font-semibold text-amber-200">
                  হার্ডওয়্যার সীমাবদ্ধতা: প্রকৃত আউটপুট {streamInfo.width}×{streamInfo.height}{' '}
                  <span aria-hidden="true">·</span> {streamInfo.frameRate || '?'} FPS{' '}
                  <span aria-hidden="true">·</span> {streamInfo.fileExtension.toUpperCase()}
                </p>
                {warningExpanded ? (
                  <ul className="mt-1.5 space-y-1 text-[11px] text-amber-100/90 list-disc pl-4">
                    {streamInfo.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                    {capabilities && (
                      <li>
                        সেন্সরের সর্বোচ্চ ক্ষমতা: {capabilities.maxWidth}×{capabilities.maxHeight} @{' '}
                        {Math.round(capabilities.maxFrameRate)} FPS
                      </li>
                    )}
                  </ul>
                ) : (
                  <p className="text-[11px] text-amber-200/80 mt-0.5">
                    বিস্তারিত দেখতে এখানে ট্যাপ করুন
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Loading Overlay */}
        {isLoading && !streamReady && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#09090B]/95 p-6 text-center">
            <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
            <p className="text-sm font-medium text-zinc-200">
              1080p 30FPS ক্যামেরা হার্ডওয়্যার চালু হচ্ছে...
            </p>
          </div>
        )}

        {/* Permission / Camera Error State */}
        {permissionError && !isLoading && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#09090B]/95 p-6 text-center z-30"
          >
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center">
              <Camera className="w-7 h-7 text-amber-400" />
            </div>
            <div className="space-y-1.5 max-w-xs">
              <h2 className="text-base font-semibold text-white">
                ক্যামেরা ও মাইক্রোফোন অনুমতি প্রয়োজন
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed">{permissionError}</p>
            </div>
            <button
              type="button"
              onClick={onRequestCamera}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-sm font-semibold hover:bg-amber-400 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              ক্যামেরা চালু করুন
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
