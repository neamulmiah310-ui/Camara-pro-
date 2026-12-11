import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Film,
  Settings,
  ShieldCheck,
  Zap,
  ZapOff,
} from 'lucide-react';
import { CameraControls } from './components/CameraControls';
import { GalleryModal } from './components/GalleryModal';
import { SettingsSheet } from './components/SettingsSheet';
import { Viewfinder } from './components/Viewfinder';
import type {
  ActualStreamInfo,
  CameraCapabilitiesReport,
  CameraDeviceOption,
  CameraSettingsState,
  FacingMode,
  RecordedVideoItem,
} from './types/camera';
import {
  applyHardwareConstraints,
  extractCapabilitiesReport,
  getBitratesForQuality,
  listVideoDevices,
  openCameraStream,
  triggerTapToFocus,
  verifyStreamInfo,
} from './utils/cameraHardware';
import {
  deleteGalleryVideo,
  extractVideoMetadataAndThumbnail,
  formatBytes,
  formatDuration,
  formatFilename,
  getAllGalleryVideos,
  saveVideoToGallery,
  triggerDeviceDownload,
} from './utils/galleryDb';

const INITIAL_SETTINGS: CameraSettingsState = {
  facingMode: 'environment',
  selectedDeviceId: null,
  qualityTier: 'high',
  audioHighQuality: true,
  focusMode: 'continuous',
  focusDistance: 0.5,
  exposureMode: 'continuous',
  exposureCompensation: 0,
  exposureTime: 100,
  iso: 100,
  zoom: 1,
  torch: false,
  whiteBalanceAuto: true,
  stabilizationEnabled: true,
  showGrid: false,
  mirrorFrontPreview: true,
};

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const recordingStartFpsRef = useRef<number>(30);

  const [settings, setSettings] = useState<CameraSettingsState>(INITIAL_SETTINGS);
  const [capabilities, setCapabilities] = useState<CameraCapabilitiesReport | null>(null);
  const [streamInfo, setStreamInfo] = useState<ActualStreamInfo | null>(null);
  const [devices, setDevices] = useState<CameraDeviceOption[]>([]);
  const [streamReady, setStreamReady] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryVideos, setGalleryVideos] = useState<RecordedVideoItem[]>([]);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  // Load persisted videos from IndexedDB Gallery on mount
  useEffect(() => {
    getAllGalleryVideos()
      .then(setGalleryVideos)
      .catch(() => {
        // IndexedDB unavailable in restricted iframe contexts
      });
  }, []);

  const stopAudioMeter = useCallback(() => {
    if (meterRafRef.current !== null) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(
    (stream: MediaStream) => {
      stopAudioMeter();
      const audioTrack = stream.getAudioTracks()[0];
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!audioTrack || audioTrack.readyState === 'ended' || !AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(new MediaStream([audioTrack]));
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            sum += norm * norm;
          }
          const rms = Math.sqrt(sum / data.length);
          setAudioLevel(Math.min(1, rms * 3.5));
          meterRafRef.current = requestAnimationFrame(tick);
        };
        meterRafRef.current = requestAnimationFrame(tick);
      } catch {
        // Ignore AudioContext restriction errors
      }
    },
    [stopAudioMeter]
  );

  const stopActiveStream = useCallback(() => {
    stopAudioMeter();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStreamReady(false);
  }, [stopAudioMeter]);

  const initCamera = useCallback(
    async (
      targetFacing: FacingMode,
      targetDeviceId: string | null,
      audioHighQuality: boolean
    ) => {
      setIsLoading(true);
      setPermissionError(null);
      stopActiveStream();

      if (!navigator.mediaDevices?.getUserMedia) {
        setPermissionError(
          window.isSecureContext
            ? 'এই ব্রাউজারটি ক্যামেরা অ্যাক্সেস সমর্থন করে না। অনুগ্রহ করে Android Chrome ব্যবহার করুন।'
            : 'ক্যামেরা ব্যবহারের জন্য HTTPS নিরাপদ সংযোগ প্রয়োজন।'
        );
        setIsLoading(false);
        return;
      }

      try {
        const stream = await openCameraStream(
          targetFacing,
          targetDeviceId,
          audioHighQuality
        );
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const videoTrack = stream.getVideoTracks()[0];
        const capsReport = videoTrack ? extractCapabilitiesReport(videoTrack) : null;
        const verified = verifyStreamInfo(stream, targetFacing);
        const availableDevices = await listVideoDevices();

        setDevices(availableDevices);
        setCapabilities(capsReport);
        setStreamInfo(verified);
        setStreamReady(true);
        startAudioMeter(stream);

        // Sync initial hardware numeric values with actual sensor range
        setSettings((prev) => {
          const synced: CameraSettingsState = {
            ...prev,
            facingMode: targetFacing,
            selectedDeviceId: targetDeviceId,
            torch: false,
            focusMode: capsReport?.supportsAutoFocus ? 'continuous' : prev.focusMode,
            focusDistance: capsReport?.focusDistance.supported
              ? capsReport.focusDistance.current
              : prev.focusDistance,
            exposureMode: capsReport?.supportsAutoExposure
              ? 'continuous'
              : prev.exposureMode,
            exposureCompensation: capsReport?.exposureCompensation.supported
              ? capsReport.exposureCompensation.current
              : 0,
            exposureTime: capsReport?.exposureTime.supported
              ? capsReport.exposureTime.current
              : prev.exposureTime,
            iso: capsReport?.iso.supported ? capsReport.iso.current : prev.iso,
            zoom: capsReport?.zoom.supported ? capsReport.zoom.current : 1,
          };
          void applyHardwareConstraints(videoTrack, capsReport, synced);
          return synced;
        });
      } catch (err) {
        let message =
          'ক্যামেরা চালু করতে সমস্যা হয়েছে। অনুগ্রহ করে ব্রাউজারের ক্যামেরা ও মাইক্রোফোন অনুমতি দিন।';
        if (err instanceof DOMException) {
          if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            message =
              'ক্যামেরা বা মাইক্রোফোন পারমিশন বাতিল করা হয়েছে। সেটিংস থেকে অনুমতি দিয়ে আবার চেষ্টা করুন।';
          } else if (err.name === 'NotFoundError') {
            message = 'এই ডিভাইসে কোনো ক্যামেরা হার্ডওয়্যার পাওয়া যায়নি।';
          } else if (err.name === 'NotReadableError') {
            message =
              'ক্যামেরাটি অন্য কোনো অ্যাপ ব্যবহার করছে। অন্য অ্যাপ বন্ধ করে আবার চেষ্টা করুন।';
          }
        }
        setPermissionError(message);
      } finally {
        setIsLoading(false);
      }
    },
    [startAudioMeter, stopActiveStream]
  );

  // Initialize camera on first mount
  useEffect(() => {
    void initCamera('environment', null, true);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      stopActiveStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update hardware constraints whenever focus, exposure, zoom, torch, WB, or stabilization changes
  const handleUpdateSettings = useCallback(
    (patch: Partial<CameraSettingsState>) => {
      const audioChanged =
        typeof patch.audioHighQuality === 'boolean' &&
        patch.audioHighQuality !== settings.audioHighQuality;

      setSettings((prev) => {
        const next = { ...prev, ...patch };
        const track = streamRef.current?.getVideoTracks()[0];
        void applyHardwareConstraints(track, capabilities, next);
        return next;
      });

      if (audioChanged && !isRecording) {
        void initCamera(
          settings.facingMode,
          settings.selectedDeviceId,
          Boolean(patch.audioHighQuality)
        );
      }
    },
    [capabilities, initCamera, isRecording, settings.audioHighQuality, settings.facingMode, settings.selectedDeviceId]
  );

  const handleSwitchCamera = useCallback(() => {
    if (isRecording) return;
    const nextFacing: FacingMode =
      settings.facingMode === 'environment' ? 'user' : 'environment';
    void initCamera(nextFacing, null, settings.audioHighQuality);
  }, [initCamera, isRecording, settings.audioHighQuality, settings.facingMode]);

  const handleSelectDevice = useCallback(
    (deviceId: string) => {
      if (isRecording) return;
      const chosen = devices.find((d) => d.deviceId === deviceId);
      const inferred: FacingMode =
        chosen?.inferredFacing === 'user' ? 'user' : 'environment';
      void initCamera(inferred, deviceId, settings.audioHighQuality);
    },
    [devices, initCamera, isRecording, settings.audioHighQuality]
  );

  const handleTapToFocus = useCallback(
    (normX: number, normY: number) => {
      const track = streamRef.current?.getVideoTracks()[0];
      void triggerTapToFocus(track, capabilities, normX, normY, settings.focusMode);
    },
    [capabilities, settings.focusMode]
  );

  const startRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || !streamInfo || isRecording) return;

    if (typeof MediaRecorder === 'undefined') {
      setSavedToast('এই ব্রাউজারটি ভিডিও রেকর্ডিং (MediaRecorder) সমর্থন করে না।');
      window.setTimeout(() => setSavedToast(null), 4000);
      return;
    }

    chunksRef.current = [];
    const { videoBitsPerSecond, audioBitsPerSecond } = getBitratesForQuality(
      settings.qualityTier,
      settings.audioHighQuality
    );

    const recorderOptions: MediaRecorderOptions = {
      videoBitsPerSecond,
      audioBitsPerSecond,
    };
    if (streamInfo.mimeType) {
      recorderOptions.mimeType = streamInfo.mimeType;
    }

    const createRecorder = (useCustomOptions: boolean): MediaRecorder => {
      return useCustomOptions
        ? new MediaRecorder(stream, recorderOptions)
        : new MediaRecorder(stream);
    };

    let recorder: MediaRecorder;
    try {
      recorder = createRecorder(true);
    } catch {
      recorder = createRecorder(false);
    }

    recordingStartFpsRef.current = streamInfo.frameRate || 30;
    const capturedFacing = settings.facingMode;
    const fallbackWidth = streamInfo.width;
    const fallbackHeight = streamInfo.height;
    const startTimeMs = Date.now();

    const attachHandlers = (rec: MediaRecorder) => {
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      rec.onerror = () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsRecording(false);
        setIsPaused(false);
        setRecordingSeconds(0);
        setSavedToast('ভিডিও রেকর্ডিংয়ের সময় হার্ডওয়্যার এনকোডার এরর হয়েছে।');
        window.setTimeout(() => setSavedToast(null), 4000);
      };

      rec.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }

        const finalMime =
          rec.mimeType || streamInfo.mimeType || 'video/mp4';
        const isActualMp4 = finalMime.toLowerCase().includes('mp4');
        const ext: 'mp4' | 'webm' = isActualMp4 ? 'mp4' : 'webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];

        const filename = formatFilename(ext);
        const elapsedSec = Math.max(1, Math.round((Date.now() - startTimeMs) / 1000));
        const meta = await extractVideoMetadataAndThumbnail(blob);

        const newItem: RecordedVideoItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          filename,
          mimeType: finalMime,
          createdAt: Date.now(),
          durationSec: meta.durationSec > 0 ? meta.durationSec : elapsedSec,
          width: meta.width > 0 ? meta.width : fallbackWidth,
          height: meta.height > 0 ? meta.height : fallbackHeight,
          fps: recordingStartFpsRef.current,
          sizeBytes: blob.size,
          facingMode: capturedFacing,
          blob,
          thumbnailDataUrl: meta.thumbnailDataUrl,
        };

        try {
          await saveVideoToGallery(newItem);
        } catch {
          // Continue even if IndexedDB quota is constrained
        }

        setGalleryVideos((prev) => [newItem, ...prev]);

        // Automatically save to device Downloads/Gallery as well
        triggerDeviceDownload(blob, filename);

        setSavedToast(
          `ভিডিও সেভ হয়েছে: ${newItem.width}×${newItem.height} · ${ext.toUpperCase()} (${formatBytes(
            newItem.sizeBytes
          )})`
        );
        window.setTimeout(() => setSavedToast(null), 4500);

        setIsRecording(false);
        setIsPaused(false);
        setRecordingSeconds(0);
      };
    };

    attachHandlers(recorder);

    try {
      recorder.start(1000);
    } catch {
      try {
        recorder = createRecorder(false);
        attachHandlers(recorder);
        recorder.start(1000);
      } catch {
        setSavedToast('এই ডিভাইসে রেকর্ডিং শুরু করা যায়নি। সেটিংস পরিবর্তন করে চেষ্টা করুন।');
        window.setTimeout(() => setSavedToast(null), 4000);
        return;
      }
    }

    recorderRef.current = recorder;
    setIsRecording(true);
    setIsPaused(false);
    setRecordingSeconds(0);

    timerRef.current = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
  }, [isRecording, settings.audioHighQuality, settings.facingMode, settings.qualityTier, streamInfo]);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
  }, []);

  const handleToggleRecord = useCallback(() => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [isRecording, startRecording, stopRecording]);

  const handleTogglePause = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || !isRecording) return;

    if (recorder.state === 'recording' && typeof recorder.pause === 'function') {
      recorder.pause();
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsPaused(true);
    } else if (recorder.state === 'paused' && typeof recorder.resume === 'function') {
      recorder.resume();
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
      setIsPaused(false);
    }
  }, [isRecording]);

  const handleDeleteVideo = useCallback(async (id: string) => {
    await deleteGalleryVideo(id).catch(() => {});
    setGalleryVideos((prev) => prev.filter((v) => v.id !== id));
  }, []);

  const resolutionSummary = streamInfo
    ? `${streamInfo.width}×${streamInfo.height} · ${streamInfo.frameRate || 30} FPS · ${
        streamInfo.isMp4 ? 'MP4' : streamInfo.fileExtension.toUpperCase()
      }`
    : '1080p · 9:16 · 30 FPS · MP4';

  const canSwitchCamera = devices.length > 1 || streamReady;

  return (
    <div className="h-[100dvh] w-full bg-[#09090B] text-zinc-100 flex flex-col lg:flex-row overflow-hidden">
      {/* Main Camera Viewport Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Bar: Flashlight · Resolution/FPS Readout · Settings */}
        <header className="w-full h-13 pt-safe px-3 sm:px-5 flex items-center justify-between gap-2 bg-[#09090B]/95 border-b border-white/10 shrink-0 z-30">
          {/* Flashlight Toggle */}
          <button
            type="button"
            disabled={!streamReady || !capabilities?.supportsTorch}
            onClick={() => handleUpdateSettings({ torch: !settings.torch })}
            aria-label={settings.torch ? 'ফ্ল্যাশলাইট বন্ধ করুন' : 'ফ্ল্যাশলাইট চালু করুন'}
            title={
              capabilities?.supportsTorch
                ? 'ফ্ল্যাশলাইট On/Off'
                : 'এই ক্যামেরায় ফ্ল্যাশলাইট সমর্থিত নয়'
            }
            className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 ${
              settings.torch
                ? 'bg-amber-500 text-zinc-950'
                : 'bg-zinc-900/90 text-zinc-200 hover:bg-zinc-800 border border-white/10'
            }`}
          >
            {settings.torch ? (
              <Zap className="w-5 h-5 fill-zinc-950" />
            ) : (
              <ZapOff className="w-5 h-5" />
            )}
          </button>

          {/* Top Resolution & FPS Settings Trigger (Zero-pill clean tabular text) */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl hover:bg-zinc-900 flex items-center gap-2 text-xs sm:text-sm font-mono-tabular text-zinc-200 transition-colors cursor-pointer truncate"
          >
            <span className="truncate">{resolutionSummary}</span>
          </button>

          {/* Settings Drawer Button */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="সেটিংস খুলুন"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-zinc-900/90 border border-white/10 flex items-center justify-center text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Settings className="w-5 h-5" />
          </button>
        </header>

        {/* Saved Video Confirmation Toast */}
        {savedToast && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] flex items-center gap-2.5 rounded-xl bg-emerald-950/95 border border-emerald-500/40 backdrop-blur-md px-3.5 py-2.5 text-xs text-emerald-100 shadow-xl">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">{savedToast}</span>
            <button
              type="button"
              onClick={() => {
                setSavedToast(null);
                setGalleryOpen(true);
              }}
              className="text-amber-300 font-semibold hover:underline whitespace-nowrap cursor-pointer"
            >
              গ্যালারি দেখুন
            </button>
          </div>
        )}

        {/* Center Live Camera Preview */}
        <Viewfinder
          videoRef={videoRef}
          streamReady={streamReady}
          isLoading={isLoading}
          permissionError={permissionError}
          streamInfo={streamInfo}
          capabilities={capabilities}
          settings={settings}
          isRecording={isRecording}
          isPaused={isPaused}
          recordingSeconds={recordingSeconds}
          audioLevel={audioLevel}
          onRequestCamera={() =>
            void initCamera(
              settings.facingMode,
              settings.selectedDeviceId,
              settings.audioHighQuality
            )
          }
          onTapToFocus={handleTapToFocus}
        />

        {/* Bottom Thumb-Zone Camera Controls */}
        <CameraControls
          streamReady={streamReady}
          isRecording={isRecording}
          isPaused={isPaused}
          capabilities={capabilities}
          settings={settings}
          latestVideo={galleryVideos[0] ?? null}
          galleryCount={galleryVideos.length}
          canSwitchCamera={canSwitchCamera}
          onToggleRecord={handleToggleRecord}
          onTogglePause={handleTogglePause}
          onSwitchCamera={handleSwitchCamera}
          onOpenGallery={() => setGalleryOpen(true)}
          onUpdateSettings={handleUpdateSettings}
        />
      </div>

      {/* Desktop Studio Monitor Sidebar (ensures full 1440px desktop balance) */}
      <aside className="hidden lg:flex w-[360px] xl:w-[390px] shrink-0 border-l border-white/10 bg-[#111114] flex-col h-full overflow-y-auto p-5 gap-6">
        <div className="space-y-1">
          <h1 className="text-base font-semibold text-white">ProCam 1080 Studio</h1>
          <p className="text-xs text-zinc-400">
            সরাসরি হার্ডওয়্যার স্ট্রিম রেকর্ডিং — স্ক্রিনের কোনো UI ভিডিওতে সংরক্ষিত হয় না।
          </p>
        </div>

        {/* Live Hardware Telemetry Card */}
        <section className="rounded-2xl bg-[#18181C] border border-white/10 divide-y divide-white/5 text-xs">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-zinc-400">ক্যামেরা লেন্স</span>
            <span className="font-medium text-white truncate max-w-[190px]">
              {settings.facingMode === 'environment' ? 'Rear Camera' : 'Front Camera'}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-zinc-400">প্রকৃত রেজোলিউশন</span>
            <span
              className={`font-mono-tabular font-semibold ${
                streamInfo?.isTrue1080p ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {streamInfo ? `${streamInfo.width}×${streamInfo.height}` : '—'}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-zinc-400">প্রকৃত ফ্রেম রেট</span>
            <span
              className={`font-mono-tabular font-semibold ${
                streamInfo?.isTrue30Fps ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {streamInfo ? `${streamInfo.frameRate} FPS` : '—'}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-zinc-400">ফরম্যাট ও কোডেক</span>
            <span className="font-mono-tabular text-zinc-200">
              {streamInfo?.isMp4
                ? 'MP4 (H.264/AAC)'
                : streamInfo
                ? streamInfo.fileExtension.toUpperCase()
                : 'MP4'}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-zinc-400">হোয়াইট ব্যালেন্স</span>
            <span className="text-zinc-200">
              {settings.whiteBalanceAuto ? 'Auto' : 'Standard'}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-zinc-400">স্ট্যাবিলাইজেশন</span>
            <span className="text-zinc-200">
              {capabilities?.supportsStabilization ? 'সক্রিয়' : 'ডিভাইস অটো'}
            </span>
          </div>
        </section>

        {/* Quick Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs font-medium text-zinc-200 hover:bg-zinc-800 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-amber-400" />
            <span>সব সেটিংস</span>
          </button>
          <button
            type="button"
            onClick={() => setGalleryOpen(true)}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs font-medium text-zinc-200 hover:bg-zinc-800 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Film className="w-4 h-4 text-amber-400" />
            <span>গ্যালারি ({galleryVideos.length})</span>
          </button>
        </div>

        {/* Recent Recordings List */}
        <section className="flex-1 flex flex-col min-h-0 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>সংরক্ষিত ভিডিও</span>
            </span>
            {galleryVideos.length > 0 && (
              <button
                type="button"
                onClick={() => setGalleryOpen(true)}
                className="text-amber-400 hover:underline cursor-pointer"
              >
                সব দেখুন
              </button>
            )}
          </div>

          {galleryVideos.length === 0 ? (
            <div className="rounded-2xl border border-white/5 bg-zinc-900/40 p-4 text-xs text-zinc-500 text-center">
              রেকর্ড করা ভিডিও এখানে দেখা যাবে
            </div>
          ) : (
            <div className="space-y-2 overflow-y-auto pr-1">
              {galleryVideos.slice(0, 5).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setGalleryOpen(true)}
                  className="w-full flex items-center gap-3 p-2 rounded-xl bg-zinc-900/80 border border-white/5 hover:border-white/15 text-left transition-colors cursor-pointer"
                >
                  <div className="w-10 h-14 rounded-lg bg-black overflow-hidden shrink-0 flex items-center justify-center border border-white/10">
                    {item.thumbnailDataUrl ? (
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.filename}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Film className="w-4 h-4 text-zinc-500" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-white truncate font-mono-tabular">
                      {item.filename}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 font-mono-tabular">
                      {item.width}×{item.height} · {formatDuration(item.durationSec)} ·{' '}
                      {formatBytes(item.sizeBytes)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </aside>

      {/* Settings Bottom Sheet / Drawer */}
      <SettingsSheet
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        streamInfo={streamInfo}
        capabilities={capabilities}
        devices={devices}
        isRecording={isRecording}
        onUpdateSettings={handleUpdateSettings}
        onSelectDevice={handleSelectDevice}
      />

      {/* Gallery Viewer & Export Modal */}
      <GalleryModal
        isOpen={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        videos={galleryVideos}
        onDeleteVideo={handleDeleteVideo}
      />
    </div>
  );
}
