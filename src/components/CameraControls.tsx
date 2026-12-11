import React, { useState } from 'react';
import {
  Crosshair,
  Film,
  Focus,
  Lock,
  Pause,
  Play,
  SlidersHorizontal,
  Sun,
  SwitchCamera,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CameraCapabilitiesReport,
  CameraSettingsState,
  ExposureModeType,
  FocusModeType,
  RecordedVideoItem,
} from '../types/camera';

interface CameraControlsProps {
  streamReady: boolean;
  isRecording: boolean;
  isPaused: boolean;
  capabilities: CameraCapabilitiesReport | null;
  settings: CameraSettingsState;
  latestVideo: RecordedVideoItem | null;
  galleryCount: number;
  canSwitchCamera: boolean;
  onToggleRecord: () => void;
  onTogglePause: () => void;
  onSwitchCamera: () => void;
  onOpenGallery: () => void;
  onUpdateSettings: (patch: Partial<CameraSettingsState>) => void;
}

type ActiveDialTab = 'none' | 'focus' | 'exposure' | 'zoom';

export const CameraControls: React.FC<CameraControlsProps> = ({
  streamReady,
  isRecording,
  isPaused,
  capabilities,
  settings,
  latestVideo,
  galleryCount,
  canSwitchCamera,
  onToggleRecord,
  onTogglePause,
  onSwitchCamera,
  onOpenGallery,
  onUpdateSettings,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveDialTab>('none');

  const toggleTab = (tab: ActiveDialTab) => {
    setActiveTab((prev) => (prev === tab ? 'none' : tab));
  };

  const handleFocusMode = (mode: FocusModeType) => {
    onUpdateSettings({ focusMode: mode });
  };

  const handleExposureMode = (mode: ExposureModeType) => {
    onUpdateSettings({ exposureMode: mode });
  };

  const handleZoomStep = (delta: number) => {
    if (!capabilities?.zoom.supported) return;
    const { min, max } = capabilities.zoom;
    const next = Math.min(max, Math.max(min, Number((settings.zoom + delta).toFixed(2))));
    onUpdateSettings({ zoom: next });
  };

  const zoomPresets = capabilities?.zoom.supported
    ? [1, 2, 3, 5].filter(
        (z) => z >= capabilities.zoom.min && z <= capabilities.zoom.max
      )
    : [];

  return (
    <div className="w-full bg-[#09090B]/95 border-t border-white/10 pb-safe px-4 pt-2.5 select-none">
      <div className="max-w-md mx-auto flex flex-col gap-3">
        {/* Compact Pro Control Strip (always visible, usable even while recording) */}
        <div className="flex items-center justify-between gap-1.5">
          {/* Focus Tab Button */}
          <button
            type="button"
            disabled={!streamReady}
            onClick={() => toggleTab('focus')}
            className={`min-h-[40px] flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
              activeTab === 'focus'
                ? 'bg-amber-500 text-zinc-950'
                : 'bg-zinc-900 text-zinc-200 hover:bg-zinc-800 border border-white/10'
            }`}
          >
            <Focus className="w-3.5 h-3.5 shrink-0" />
            <span>
              {settings.focusMode === 'continuous'
                ? 'AF'
                : settings.focusMode === 'manual'
                ? 'MF'
                : 'লক'}
            </span>
          </button>

          {/* Direct Focus Lock Quick Button */}
          <button
            type="button"
            disabled={!streamReady || !capabilities?.supportsFocusLock}
            onClick={() =>
              handleFocusMode(
                settings.focusMode === 'locked' ? 'continuous' : 'locked'
              )
            }
            title={
              capabilities?.supportsFocusLock
                ? 'ফোকাস লক / আনলক'
                : 'এই ক্যামেরায় ফোকাস লক সমর্থিত নয়'
            }
            className={`min-h-[40px] flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
              settings.focusMode === 'locked'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
                : 'bg-zinc-900 text-zinc-200 hover:bg-zinc-800 border border-white/10'
            }`}
          >
            {settings.focusMode === 'locked' ? (
              <Lock className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Unlock className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>লক</span>
          </button>

          {/* Exposure Tab Button */}
          <button
            type="button"
            disabled={!streamReady}
            onClick={() => toggleTab('exposure')}
            className={`min-h-[40px] flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
              activeTab === 'exposure'
                ? 'bg-amber-500 text-zinc-950'
                : 'bg-zinc-900 text-zinc-200 hover:bg-zinc-800 border border-white/10'
            }`}
          >
            <Sun className="w-3.5 h-3.5 shrink-0" />
            <span>{settings.exposureMode === 'continuous' ? 'AE' : 'ME'}</span>
          </button>

          {/* Zoom Tab Button */}
          <button
            type="button"
            disabled={!streamReady}
            onClick={() => toggleTab('zoom')}
            className={`min-h-[40px] flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
              activeTab === 'zoom'
                ? 'bg-amber-500 text-zinc-950'
                : 'bg-zinc-900 text-zinc-200 hover:bg-zinc-800 border border-white/10'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5 shrink-0" />
            <span className="font-mono-tabular">
              {capabilities?.zoom.supported ? `${settings.zoom.toFixed(1)}x` : '1.0x'}
            </span>
          </button>
        </div>

        {/* Expandable Hardware Dial Panel */}
        {activeTab !== 'none' && streamReady && (
          <div className="rounded-2xl bg-[#141417] border border-white/10 p-3 space-y-3">
            {activeTab === 'focus' && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-300">ফোকাস মোড</span>
                  <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-lg border border-white/5">
                    <button
                      type="button"
                      disabled={!capabilities?.supportsAutoFocus}
                      onClick={() => handleFocusMode('continuous')}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer disabled:opacity-40 ${
                        settings.focusMode === 'continuous'
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      Auto Focus
                    </button>
                    <button
                      type="button"
                      disabled={!capabilities?.supportsManualFocus}
                      onClick={() => handleFocusMode('manual')}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer disabled:opacity-40 ${
                        settings.focusMode === 'manual'
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      Manual
                    </button>
                    <button
                      type="button"
                      disabled={!capabilities?.supportsFocusLock}
                      onClick={() => handleFocusMode('locked')}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer disabled:opacity-40 ${
                        settings.focusMode === 'locked'
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      Lock
                    </button>
                  </div>
                </div>

                {capabilities?.supportsManualFocus ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>ম্যানুয়াল ফোকাস দূরত্ব</span>
                      <span className="font-mono-tabular text-amber-300">
                        {settings.focusDistance.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={capabilities.focusDistance.min}
                      max={capabilities.focusDistance.max}
                      step={capabilities.focusDistance.step}
                      value={settings.focusDistance}
                      onChange={(e) =>
                        onUpdateSettings({
                          focusMode: 'manual',
                          focusDistance: parseFloat(e.target.value),
                        })
                      }
                      className="w-full camera-slider"
                    />
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-400">
                    এই ক্যামেরা হার্ডওয়্যার Manual Focus Distance স্লাইডার সাপোর্ট করে না; Auto Focus / Tap-to-Focus সক্রিয়।
                  </p>
                )}
              </>
            )}

            {activeTab === 'exposure' && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-300">এক্সপোজার মোড</span>
                  <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-lg border border-white/5">
                    <button
                      type="button"
                      disabled={!capabilities?.supportsAutoExposure}
                      onClick={() => handleExposureMode('continuous')}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer disabled:opacity-40 ${
                        settings.exposureMode === 'continuous'
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      Auto Exposure
                    </button>
                    <button
                      type="button"
                      disabled={!capabilities?.supportsManualExposure}
                      onClick={() => handleExposureMode('manual')}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer disabled:opacity-40 ${
                        settings.exposureMode === 'manual'
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      Manual
                    </button>
                  </div>
                </div>

                {capabilities?.exposureCompensation.supported && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>এক্সপোজার কম্পেনসেশন (EV)</span>
                      <span className="font-mono-tabular text-amber-300">
                        {settings.exposureCompensation > 0 ? '+' : ''}
                        {settings.exposureCompensation.toFixed(1)} EV
                      </span>
                    </div>
                    <input
                      type="range"
                      min={capabilities.exposureCompensation.min}
                      max={capabilities.exposureCompensation.max}
                      step={capabilities.exposureCompensation.step}
                      value={settings.exposureCompensation}
                      onChange={(e) =>
                        onUpdateSettings({
                          exposureCompensation: parseFloat(e.target.value),
                        })
                      }
                      className="w-full camera-slider"
                    />
                  </div>
                )}

                {settings.exposureMode === 'manual' && capabilities?.exposureTime.supported && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>শাটার স্পিড (Exposure Time)</span>
                      <span className="font-mono-tabular text-amber-300">
                        {Math.round(settings.exposureTime)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={capabilities.exposureTime.min}
                      max={capabilities.exposureTime.max}
                      step={capabilities.exposureTime.step}
                      value={settings.exposureTime}
                      onChange={(e) =>
                        onUpdateSettings({
                          exposureMode: 'manual',
                          exposureTime: parseFloat(e.target.value),
                        })
                      }
                      className="w-full camera-slider"
                    />
                  </div>
                )}

                {settings.exposureMode === 'manual' && capabilities?.iso.supported && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>ISO সংবেদনশীলতা</span>
                      <span className="font-mono-tabular text-amber-300">
                        ISO {Math.round(settings.iso)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={capabilities.iso.min}
                      max={capabilities.iso.max}
                      step={capabilities.iso.step}
                      value={settings.iso}
                      onChange={(e) =>
                        onUpdateSettings({
                          exposureMode: 'manual',
                          iso: parseFloat(e.target.value),
                        })
                      }
                      className="w-full camera-slider"
                    />
                  </div>
                )}

                {!capabilities?.supportsManualExposure &&
                  !capabilities?.exposureCompensation.supported && (
                    <p className="text-[11px] text-zinc-400">
                      এই ক্যামেরা হার্ডওয়্যার Manual Exposure নিয়ন্ত্রণ সাপোর্ট করে না; Auto Exposure চালু আছে।
                    </p>
                  )}
              </>
            )}

            {activeTab === 'zoom' && (
              <>
                {capabilities?.zoom.supported ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-300">
                        অপটিক্যাল / ডিজিটাল জুম
                      </span>
                      <div className="flex items-center gap-1.5">
                        {zoomPresets.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => onUpdateSettings({ zoom: preset })}
                            className={`px-2 py-1 rounded-md font-mono-tabular text-xs cursor-pointer transition-colors ${
                              Math.abs(settings.zoom - preset) < 0.15
                                ? 'bg-amber-500 text-zinc-950 font-semibold'
                                : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                            }`}
                          >
                            {preset}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleZoomStep(-0.5)}
                        aria-label="Zoom Out"
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                      >
                        <ZoomOut className="w-4 h-4" />
                      </button>
                      <input
                        type="range"
                        min={capabilities.zoom.min}
                        max={capabilities.zoom.max}
                        step={capabilities.zoom.step}
                        value={settings.zoom}
                        onChange={(e) =>
                          onUpdateSettings({ zoom: parseFloat(e.target.value) })
                        }
                        className="flex-1 camera-slider"
                      />
                      <button
                        type="button"
                        onClick={() => handleZoomStep(0.5)}
                        aria-label="Zoom In"
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                    <SlidersHorizontal className="w-4 h-4 shrink-0" />
                    <span>এই ক্যামেরা লেন্স হার্ডওয়্যার Zoom API সমর্থন করে না।</span>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Main Thumb-Zone Shutter Row: [Gallery] — [RECORD] — [Switch Camera / Pause] */}
        <div className="flex items-center justify-between px-3 py-1">
          {/* Left: Gallery Thumbnail or Pause/Resume while recording */}
          {isRecording ? (
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={isPaused ? 'রেকর্ডিং চালু করুন' : 'রেকর্ডিং বিরতি'}
              className="min-w-[52px] min-h-[52px] rounded-full bg-zinc-900 border border-white/15 flex items-center justify-center text-white hover:bg-zinc-800 active:scale-95 transition-transform cursor-pointer"
            >
              {isPaused ? (
                <Play className="w-5 h-5 fill-white" />
              ) : (
                <Pause className="w-5 h-5" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenGallery}
              aria-label="গ্যালারি খুলুন"
              className="relative w-[52px] h-[52px] rounded-2xl bg-zinc-900 border border-white/15 overflow-hidden flex items-center justify-center hover:border-white/35 active:scale-95 transition-transform cursor-pointer"
            >
              {latestVideo?.thumbnailDataUrl ? (
                <img
                  src={latestVideo.thumbnailDataUrl}
                  alt="সর্বশেষ ভিডিও"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Film className="w-5 h-5 text-zinc-300" />
              )}
              {galleryCount > 0 && (
                <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/80 font-mono-tabular text-[10px] font-semibold text-white">
                  {galleryCount}
                </span>
              )}
            </button>
          )}

          {/* Center: Big Record Button */}
          <button
            type="button"
            disabled={!streamReady}
            onClick={onToggleRecord}
            aria-label={isRecording ? 'রেকর্ডিং বন্ধ করুন' : 'ভিডিও রেকর্ড শুরু করুন'}
            className="relative w-[76px] h-[76px] rounded-full border-[4px] border-white flex items-center justify-center p-1.5 active:scale-95 transition-transform cursor-pointer disabled:opacity-40"
          >
            <span
              className={`block transition-all duration-200 ${
                isRecording
                  ? 'w-7 h-7 rounded-md bg-red-500'
                  : 'w-full h-full rounded-full bg-red-500 hover:bg-red-400'
              }`}
            />
          </button>

          {/* Right: Camera Switch Button (Rear / Front) */}
          <button
            type="button"
            disabled={!canSwitchCamera || isRecording}
            onClick={onSwitchCamera}
            aria-label="ক্যামেরা পরিবর্তন করুন (Rear / Front)"
            title={
              isRecording
                ? 'রেকর্ডিং চলাকালে ক্যামেরা পরিবর্তন করা যাবে না'
                : 'Rear এবং Front ক্যামেরা পরিবর্তন করুন'
            }
            className="min-w-[52px] min-h-[52px] rounded-full bg-zinc-900 border border-white/15 flex items-center justify-center text-white hover:bg-zinc-800 active:scale-95 transition-transform cursor-pointer disabled:opacity-40"
          >
            <SwitchCamera className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
