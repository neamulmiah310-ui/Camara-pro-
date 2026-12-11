import React from 'react';
import { Check, Grid3X3, Mic, ShieldCheck, Sliders, Video, X } from 'lucide-react';
import type {
  ActualStreamInfo,
  CameraCapabilitiesReport,
  CameraDeviceOption,
  CameraSettingsState,
  VideoQualityTier,
} from '../types/camera';

interface SettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  settings: CameraSettingsState;
  streamInfo: ActualStreamInfo | null;
  capabilities: CameraCapabilitiesReport | null;
  devices: CameraDeviceOption[];
  isRecording: boolean;
  onUpdateSettings: (patch: Partial<CameraSettingsState>) => void;
  onSelectDevice: (deviceId: string) => void;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  isOpen,
  onClose,
  settings,
  streamInfo,
  capabilities,
  devices,
  isRecording,
  onUpdateSettings,
  onSelectDevice,
}) => {
  if (!isOpen) return null;

  const qualityOptions: Array<{ id: VideoQualityTier; label: string; desc: string }> = [
    { id: 'high', label: 'High Quality', desc: '16 Mbps (প্রস্তাবিত)' },
    { id: 'ultra', label: 'Ultra Bitrate', desc: '24 Mbps (সর্বোচ্চ)' },
    { id: 'balanced', label: 'Standard', desc: '10 Mbps (কম স্টোরেজ)' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center lg:justify-end bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full lg:w-[420px] lg:h-full max-h-[86dvh] lg:max-h-full bg-[#141417] border-t lg:border-t-0 lg:border-l border-white/10 rounded-t-3xl lg:rounded-none flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Mobile Grab Handle */}
        <div className="lg:hidden flex justify-center pt-3 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-zinc-700" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-amber-400" />
            <h2 className="text-base font-semibold text-white">ক্যামেরা ও ভিডিও সেটিংস</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="সেটিংস বন্ধ করুন"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Settings Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {/* Section 1: Verified Video Target & Actual Stream */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
              <Video className="w-3.5 h-3.5 text-amber-400" />
              <span>ভিডিও আউটপুট ও হার্ডওয়্যার স্ট্যাটাস</span>
            </div>

            <div className="rounded-2xl bg-zinc-900/90 border border-white/10 divide-y divide-white/5 text-xs">
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-zinc-400">টার্গেট রেজোলিউশন</span>
                <span className="font-mono-tabular font-medium text-white">
                  1080p (1920×1080) · 9:16
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-zinc-400">প্রকৃত ক্যামেরা আউটপুট</span>
                <span
                  className={`font-mono-tabular font-semibold ${
                    streamInfo?.isTrue1080p ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {streamInfo
                    ? `${streamInfo.width}×${streamInfo.height}`
                    : 'অপেক্ষমান'}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-zinc-400">ফ্রেম রেট (FPS)</span>
                <span
                  className={`font-mono-tabular font-semibold ${
                    streamInfo?.isTrue30Fps ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {streamInfo ? `${streamInfo.frameRate} FPS` : '30 FPS টার্গেট'}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-zinc-400">ভিডিও ফরম্যাট</span>
                <span
                  className={`font-mono-tabular font-semibold ${
                    streamInfo?.isMp4 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {streamInfo
                    ? streamInfo.isMp4
                      ? 'MP4 (সত্যিকারের MP4)'
                      : `${streamInfo.fileExtension.toUpperCase()} (ব্রাউজার সমর্থিত)`
                    : 'MP4'}
                </span>
              </div>
            </div>
          </section>

          {/* Section 2: Video Quality Tier */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-300">
                ভিডিও কোয়ালিটি (বিটরেট)
              </span>
              {isRecording && (
                <span className="text-[11px] text-amber-400">
                  রেকর্ডিং শেষে পরিবর্তনযোগ্য
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {qualityOptions.map((opt) => {
                const active = settings.qualityTier === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isRecording}
                    onClick={() => onUpdateSettings({ qualityTier: opt.id })}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-zinc-900 border-white/10 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 3: Audio Quality */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between rounded-2xl bg-zinc-900/90 border border-white/10 px-4 py-3">
              <div className="flex items-center gap-3 pr-3">
                <Mic className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="text-sm font-medium text-white">
                    High Quality অডিও রেকর্ডিং
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    48 kHz · 256 kbps ন্যাচারাল স্টুডিও অডিও
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={isRecording}
                onClick={() =>
                  onUpdateSettings({ audioHighQuality: !settings.audioHighQuality })
                }
                aria-pressed={settings.audioHighQuality}
                className={`min-w-[52px] h-7 rounded-full p-1 transition-colors cursor-pointer disabled:opacity-50 ${
                  settings.audioHighQuality ? 'bg-amber-500' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                    settings.audioHighQuality ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Section 4: Camera Lenses (if multiple devices detected) */}
          {devices.length > 1 && (
            <section className="space-y-2">
              <span className="text-xs font-semibold text-zinc-300">
                ক্যামেরা লেন্স নির্বাচন ({devices.length}টি পাওয়া গেছে)
              </span>
              <div className="space-y-1.5">
                {devices.map((dev) => {
                  const selected =
                    settings.selectedDeviceId === dev.deviceId ||
                    (!settings.selectedDeviceId &&
                      streamInfo?.deviceLabel === dev.label);
                  return (
                    <button
                      key={dev.deviceId}
                      type="button"
                      disabled={isRecording}
                      onClick={() => onSelectDevice(dev.deviceId)}
                      className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl border text-left text-xs transition-colors cursor-pointer disabled:opacity-50 ${
                        selected
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-zinc-900 border-white/10 text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      <span className="truncate pr-2">{dev.label}</span>
                      {selected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Section 5: Stabilization, White Balance & Viewfinder Aids */}
          <section className="space-y-2">
            <span className="text-xs font-semibold text-zinc-300">
              ক্যামেরা ফিচার ও ভিউফাইন্ডার
            </span>
            <div className="rounded-2xl bg-zinc-900/90 border border-white/10 divide-y divide-white/5">
              {/* Stabilization */}
              <div className="flex items-center justify-between px-4 py-3">
                <div className="pr-3">
                  <div className="text-sm font-medium text-white">
                    Camera Stabilization
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {capabilities?.stabilizationLabel || 'হার্ডওয়্যার পরীক্ষা করা হচ্ছে...'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!capabilities?.supportsStabilization}
                  onClick={() =>
                    onUpdateSettings({
                      stabilizationEnabled: !settings.stabilizationEnabled,
                    })
                  }
                  aria-pressed={settings.stabilizationEnabled}
                  className={`min-w-[52px] h-7 rounded-full p-1 transition-colors cursor-pointer disabled:opacity-40 ${
                    settings.stabilizationEnabled && capabilities?.supportsStabilization
                      ? 'bg-amber-500'
                      : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                      settings.stabilizationEnabled && capabilities?.supportsStabilization
                        ? 'translate-x-6'
                        : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* White Balance Auto */}
              <div className="flex items-center justify-between px-4 py-3">
                <div className="pr-3">
                  <div className="text-sm font-medium text-white">
                    White Balance Auto
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {capabilities?.supportsAutoWhiteBalance
                      ? 'হার্ডওয়্যার অটো হোয়াইট ব্যালেন্স সক্রিয়'
                      : 'ডিফল্ট অটো হোয়াইট ব্যালেন্স'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ whiteBalanceAuto: !settings.whiteBalanceAuto })
                  }
                  aria-pressed={settings.whiteBalanceAuto}
                  className={`min-w-[52px] h-7 rounded-full p-1 transition-colors cursor-pointer ${
                    settings.whiteBalanceAuto ? 'bg-amber-500' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                      settings.whiteBalanceAuto ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Rule of Thirds Grid */}
              <div className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-2.5 pr-3">
                  <Grid3X3 className="w-4 h-4 text-zinc-400 shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-white">ফ্রেমিং গ্রিড (৩×৩)</div>
                    <div className="text-[11px] text-zinc-400">
                      শুধু স্ক্রিনে দেখাবে, ভিডিওতে রেকর্ড হবে না
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ showGrid: !settings.showGrid })}
                  aria-pressed={settings.showGrid}
                  className={`min-w-[52px] h-7 rounded-full p-1 transition-colors cursor-pointer ${
                    settings.showGrid ? 'bg-amber-500' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                      settings.showGrid ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Section 6: Hardware Capability Matrix */}
          {capabilities && (
            <section className="space-y-2 pb-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>সক্রিয় লেন্স হার্ডওয়্যার সাপোর্ট</span>
              </div>
              <div className="rounded-2xl bg-zinc-900/70 border border-white/10 p-3.5 grid grid-cols-2 gap-y-2 gap-x-3 text-[11px]">
                <CapabilityRow label="Auto Focus" ok={capabilities.supportsAutoFocus} />
                <CapabilityRow label="Manual Focus" ok={capabilities.supportsManualFocus} />
                <CapabilityRow label="Focus Lock" ok={capabilities.supportsFocusLock} />
                <CapabilityRow label="Auto Exposure" ok={capabilities.supportsAutoExposure} />
                <CapabilityRow
                  label="Manual Exposure"
                  ok={capabilities.supportsManualExposure}
                />
                <CapabilityRow label="Hardware Zoom" ok={capabilities.zoom.supported} />
                <CapabilityRow label="Flashlight" ok={capabilities.supportsTorch} />
                <CapabilityRow
                  label="White Balance Auto"
                  ok={capabilities.supportsAutoWhiteBalance}
                />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

const CapabilityRow: React.FC<{ label: string; ok: boolean }> = ({ label, ok }) => (
  <div className="flex items-center justify-between gap-2">
    <span className="text-zinc-400 truncate">{label}</span>
    <span className={ok ? 'text-emerald-400 font-medium' : 'text-zinc-500'}>
      {ok ? 'সমর্থিত' : 'নেই'}
    </span>
  </div>
);
