import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import type { RecordedVideoItem } from '../types/camera';
import {
  formatBytes,
  formatDuration,
  shareOrSaveToDeviceGallery,
  triggerDeviceDownload,
} from '../utils/galleryDb';

interface GalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  videos: RecordedVideoItem[];
  onDeleteVideo: (id: string) => void;
}

export const GalleryModal: React.FC<GalleryModalProps> = ({
  isOpen,
  onClose,
  videos,
  onDeleteVideo,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const activeVideo = useMemo(() => {
    if (!videos.length) return null;
    return videos.find((v) => v.id === selectedId) ?? videos[0];
  }, [videos, selectedId]);

  const activeVideoUrl = useMemo(() => {
    if (!activeVideo) return null;
    return URL.createObjectURL(activeVideo.blob);
  }, [activeVideo]);

  useEffect(() => {
    return () => {
      if (activeVideoUrl) URL.revokeObjectURL(activeVideoUrl);
    };
  }, [activeVideoUrl]);

  if (!isOpen) return null;

  const handleSaveToDevice = async (item: RecordedVideoItem) => {
    const result = await shareOrSaveToDeviceGallery(item);
    setActionMessage(
      result === 'shared'
        ? 'ডিভাইস শেয়ার / গ্যালারিতে পাঠানো হয়েছে।'
        : `${item.filename} ডিভাইসে ডাউনলোড হয়েছে।`
    );
    window.setTimeout(() => setActionMessage(null), 3000);
  };

  const handleDirectDownload = (item: RecordedVideoItem) => {
    triggerDeviceDownload(item.blob, item.filename);
    setActionMessage(`${item.filename} ডিভাইসে সেভ করা হয়েছে।`);
    window.setTimeout(() => setActionMessage(null), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#09090B] flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-white/10 pt-safe">
        <div className="flex items-center gap-2.5">
          <Film className="w-5 h-5 text-amber-400" />
          <h2 className="text-base font-semibold text-white">
            ভিডিও গ্যালারি ({videos.length})
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="গ্যালারি বন্ধ করুন"
          className="min-w-[44px] min-h-[44px] rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-200 hover:bg-zinc-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {actionMessage && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl bg-emerald-950/90 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {videos.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center">
            <Film className="w-7 h-7 text-zinc-500" />
          </div>
          <h3 className="text-base font-semibold text-white">
            এখনো কোনো ভিডিও রেকর্ড করা হয়নি
          </h3>
          <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
            ক্যামেরায় ফিরে লাল Record বাটনে চাপ দিলে আপনার ভিডিও সরাসরি এখানে এবং ডিভাইসে সেভ হবে।
          </p>
        </div>
      ) : (
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
          {/* Active Video Player */}
          {activeVideo && activeVideoUrl && (
            <div className="flex-1 flex flex-col bg-black p-4 lg:p-6 overflow-y-auto">
              <div className="flex-1 min-h-[280px] flex items-center justify-center">
                <video
                  key={activeVideo.id}
                  src={activeVideoUrl}
                  controls
                  playsInline
                  className="max-h-[52dvh] lg:max-h-[68dvh] w-auto rounded-2xl border border-white/10 bg-black"
                />
              </div>

              {/* Verified Video Metadata Strip (unboxed, tabular) */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                <div className="space-y-1">
                  <div className="text-sm font-medium text-white font-mono-tabular">
                    {activeVideo.filename}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono-tabular">
                    <span>
                      {activeVideo.width > 0
                        ? `${activeVideo.width}×${activeVideo.height}`
                        : 'যাচাইকৃত স্ট্রিম'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeVideo.fps > 0 ? `${activeVideo.fps} FPS` : '30 FPS'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDuration(activeVideo.durationSec)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatBytes(activeVideo.sizeBytes)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activeVideo.facingMode === 'environment' ? 'Rear' : 'Front'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDirectDownload(activeVideo)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>গ্যালারিতে সেভ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveToDevice(activeVideo)}
                    aria-label="শেয়ার করুন"
                    className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-zinc-900 border border-white/10 text-zinc-200 hover:bg-zinc-800 flex items-center justify-center cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onDeleteVideo(activeVideo.id);
                      if (selectedId === activeVideo.id) setSelectedId(null);
                    }}
                    aria-label="ভিডিও মুছে ফেলুন"
                    className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-zinc-900 border border-white/10 text-red-400 hover:bg-red-950/60 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Recorded Video List */}
          <aside className="lg:w-[340px] border-t lg:border-t-0 lg:border-l border-white/10 bg-[#141417] overflow-y-auto p-3 space-y-2 max-h-[30dvh] lg:max-h-full">
            {videos.map((item) => {
              const isSelected = activeVideo?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full flex items-center gap-3 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-400/70'
                      : 'bg-zinc-900/80 border-white/5 hover:border-white/15'
                  }`}
                >
                  <div className="w-12 h-16 rounded-lg bg-black overflow-hidden shrink-0 flex items-center justify-center border border-white/10">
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
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-white truncate font-mono-tabular">
                      {item.filename}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-1 font-mono-tabular">
                      {item.width}×{item.height} · {formatDuration(item.durationSec)} ·{' '}
                      {formatBytes(item.sizeBytes)}
                    </div>
                  </div>
                </button>
              );
            })}
          </aside>
        </div>
      )}
    </div>
  );
};
