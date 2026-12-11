import type {
  ActualStreamInfo,
  CameraCapabilitiesReport,
  CameraDeviceOption,
  CameraSettingsState,
  ExposureModeType,
  FacingMode,
  FocusModeType,
  NumericRangeCapability,
  VideoQualityTier,
} from '../types/camera';

interface MediaCapabilityRange {
  min?: number;
  max?: number;
  step?: number;
}

interface ExtendedTrackCapabilities extends MediaTrackCapabilities {
  focusMode?: string[];
  focusDistance?: MediaCapabilityRange;
  exposureMode?: string[];
  exposureCompensation?: MediaCapabilityRange;
  exposureTime?: MediaCapabilityRange;
  iso?: MediaCapabilityRange;
  zoom?: MediaCapabilityRange;
  torch?: boolean;
  whiteBalanceMode?: string[];
  videoStabilization?: boolean[];
  imageStabilization?: boolean[];
}

interface ExtendedTrackSettings extends MediaTrackSettings {
  focusMode?: string;
  focusDistance?: number;
  exposureMode?: string;
  exposureCompensation?: number;
  exposureTime?: number;
  iso?: number;
  zoom?: number;
  torch?: boolean;
  whiteBalanceMode?: string;
  videoStabilization?: boolean;
}

interface ExtendedConstraintSet extends MediaTrackConstraintSet {
  focusMode?: string;
  focusDistance?: number;
  exposureMode?: string;
  exposureCompensation?: number;
  exposureTime?: number;
  iso?: number;
  zoom?: number;
  torch?: boolean;
  whiteBalanceMode?: string;
  pointsOfInterest?: Array<{ x: number; y: number }>;
  videoStabilization?: boolean;
}

export function negotiateRecorderMimeType(): {
  mimeType: string;
  isMp4: boolean;
  fileExtension: 'mp4' | 'webm';
} {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/mp4', isMp4: false, fileExtension: 'mp4' };
  }

  const mp4Candidates = [
    'video/mp4;codecs=avc1.64002a,mp4a.40.2',
    'video/mp4;codecs=avc1.4d402a,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=h264,aac',
    'video/mp4;codecs=avc1',
    'video/mp4',
  ];

  for (const candidate of mp4Candidates) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return { mimeType: candidate, isMp4: true, fileExtension: 'mp4' };
    }
  }

  const webmCandidates = [
    'video/webm;codecs=h264,opus',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];

  for (const candidate of webmCandidates) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return { mimeType: candidate, isMp4: false, fileExtension: 'webm' };
    }
  }

  return { mimeType: '', isMp4: false, fileExtension: 'webm' };
}

export function getBitratesForQuality(
  tier: VideoQualityTier,
  audioHighQuality: boolean
): { videoBitsPerSecond: number; audioBitsPerSecond: number } {
  const videoMap: Record<VideoQualityTier, number> = {
    ultra: 24_000_000,
    high: 16_000_000,
    balanced: 10_000_000,
  };

  return {
    videoBitsPerSecond: videoMap[tier],
    audioBitsPerSecond: audioHighQuality ? 256_000 : 128_000,
  };
}

export async function listVideoDevices(): Promise<CameraDeviceOption[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter((d) => d.kind === 'videoinput')
    .map((d, index) => {
      const lower = d.label.toLowerCase();
      let inferredFacing: FacingMode | 'unknown' = 'unknown';
      if (lower.includes('back') || lower.includes('rear') || lower.includes('environment')) {
        inferredFacing = 'environment';
      } else if (lower.includes('front') || lower.includes('user') || lower.includes('selfie')) {
        inferredFacing = 'user';
      }
      return {
        deviceId: d.deviceId,
        label: d.label || `ক্যামেরা ${index + 1}`,
        inferredFacing,
      };
    });
}

function buildAudioConstraint(highQuality: boolean): MediaTrackConstraints | boolean {
  if (!highQuality) return true;
  return {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    sampleRate: { ideal: 48000 },
    channelCount: { ideal: 2 },
  };
}

export async function openCameraStream(
  facingMode: FacingMode,
  selectedDeviceId: string | null,
  audioHighQuality: boolean
): Promise<MediaStream> {
  const baseTarget: MediaTrackConstraints = selectedDeviceId
    ? { deviceId: { exact: selectedDeviceId } }
    : { facingMode: { exact: facingMode } };

  const audioConstraint = buildAudioConstraint(audioHighQuality);

  // Ordered attempts from strictest genuine 9:16 1080p 30fps down to hardware fallback
  const videoAttempts: MediaTrackConstraints[] = [
    // 1. Strict portrait 1080x1920 @ 30fps (native Android 9:16 1080p)
    {
      ...baseTarget,
      width: { exact: 1080 },
      height: { exact: 1920 },
      frameRate: { ideal: 30, max: 30 },
    },
    // 2. Minimum 1080x1920 portrait @ 30fps
    {
      ...baseTarget,
      width: { min: 1080, ideal: 1080 },
      height: { min: 1920, ideal: 1920 },
      frameRate: { ideal: 30, max: 30 },
    },
    // 3. Strict 1920x1080 @ 30fps (sensors reporting landscape native resolution)
    {
      ...baseTarget,
      width: { exact: 1920 },
      height: { exact: 1080 },
      frameRate: { ideal: 30, max: 30 },
    },
    // 4. Ideal 1080p @ 30fps with 9:16 aspect hint
    {
      ...baseTarget,
      width: { ideal: 1080 },
      height: { ideal: 1920 },
      aspectRatio: { ideal: 9 / 16 },
      frameRate: { ideal: 30, max: 30 },
    },
    // 5. Ideal 1920x1080 @ 30fps
    {
      ...baseTarget,
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 30 },
    },
    // 6. Relaxed facingMode fallback (e.g. single-camera desktop without exact facingMode)
    {
      facingMode,
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 30 },
    },
    // 7. Last resort basic stream so user gets a clear hardware warning instead of black screen
    {
      facingMode,
    },
  ];

  let lastError: unknown = null;

  for (const videoConstraint of videoAttempts) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: audioConstraint,
      });
      return stream;
    } catch (err) {
      lastError = err;
      // If permission denied or hardware not found, abort immediately
      if (
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' ||
          err.name === 'PermissionDeniedError' ||
          err.name === 'NotFoundError' ||
          err.name === 'NotReadableError')
      ) {
        if (err.name === 'NotAllowedError' || err.name === 'NotFoundError') {
          throw err;
        }
      }
    }
  }

  // Try without custom audio constraints in case microphone rejected 48kHz stereo
  for (const videoConstraint of videoAttempts.slice(3)) {
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: true,
      });
    } catch (err) {
      lastError = err;
    }
  }

  // Final attempt video-only if no microphone is present
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    });
  } catch {
    throw lastError ?? new Error('ক্যামেরা চালু করা যায়নি।');
  }
}

function makeRange(
  cap: MediaCapabilityRange | undefined,
  currentVal: number | undefined,
  fallbackCurrent = 0
): NumericRangeCapability {
  if (!cap || typeof cap.min !== 'number' || typeof cap.max !== 'number') {
    return { supported: false, min: 0, max: 1, step: 0.1, current: fallbackCurrent };
  }
  return {
    supported: true,
    min: cap.min,
    max: cap.max,
    step: cap.step && cap.step > 0 ? cap.step : (cap.max - cap.min) / 100 || 0.1,
    current: typeof currentVal === 'number' ? currentVal : cap.min,
  };
}

export function extractCapabilitiesReport(track: MediaStreamTrack): CameraCapabilitiesReport {
  let caps: ExtendedTrackCapabilities = {};
  let settings: ExtendedTrackSettings = {};

  try {
    if (typeof track.getCapabilities === 'function') {
      caps = (track.getCapabilities() as ExtendedTrackCapabilities) || {};
    }
  } catch {
    caps = {};
  }

  try {
    if (typeof track.getSettings === 'function') {
      settings = (track.getSettings() as ExtendedTrackSettings) || {};
    }
  } catch {
    settings = {};
  }

  const supportedConstraints = navigator.mediaDevices?.getSupportedConstraints
    ? (navigator.mediaDevices.getSupportedConstraints() as Record<string, boolean>)
    : {};

  const focusModes = Array.isArray(caps.focusMode) ? caps.focusMode : [];
  const exposureModes = Array.isArray(caps.exposureMode) ? caps.exposureMode : [];
  const whiteBalanceModes = Array.isArray(caps.whiteBalanceMode) ? caps.whiteBalanceMode : [];

  const focusDistance = makeRange(caps.focusDistance, settings.focusDistance, 0.5);
  const exposureCompensation = makeRange(
    caps.exposureCompensation,
    settings.exposureCompensation,
    0
  );
  const exposureTime = makeRange(caps.exposureTime, settings.exposureTime, 100);
  const iso = makeRange(caps.iso, settings.iso, 100);
  const zoom = makeRange(caps.zoom, settings.zoom, 1);

  const supportsStabilization = Boolean(
    supportedConstraints.videoStabilization ||
      Array.isArray(caps.videoStabilization) ||
      Array.isArray(caps.imageStabilization)
  );

  return {
    focusModes,
    supportsAutoFocus: focusModes.includes('continuous') || focusModes.includes('single-shot'),
    supportsManualFocus: focusModes.includes('manual') && focusDistance.supported,
    supportsFocusLock:
      focusModes.includes('manual') || focusModes.includes('single-shot'),
    focusDistance,

    exposureModes,
    supportsAutoExposure: exposureModes.includes('continuous'),
    supportsManualExposure:
      (exposureModes.includes('manual') && (exposureTime.supported || iso.supported)) ||
      exposureCompensation.supported,
    exposureCompensation,
    exposureTime,
    iso,

    zoom,
    supportsTorch: Boolean(caps.torch),

    whiteBalanceModes,
    supportsAutoWhiteBalance: whiteBalanceModes.includes('continuous'),

    supportsStabilization,
    stabilizationLabel: supportsStabilization
      ? 'হার্ডওয়্যার স্ট্যাবিলাইজেশন সমর্থিত'
      : 'ব্রাউজার API-তে স্ট্যাবিলাইজেশন নিয়ন্ত্রণ নেই (ডিভাইস অটো ব্যবহার করে)',

    maxWidth: caps.width?.max ?? settings.width ?? 0,
    maxHeight: caps.height?.max ?? settings.height ?? 0,
    maxFrameRate: caps.frameRate?.max ?? settings.frameRate ?? 0,
  };
}

export function verifyStreamInfo(
  stream: MediaStream,
  facingMode: FacingMode
): ActualStreamInfo {
  const videoTrack = stream.getVideoTracks()[0];
  const audioTrack = stream.getAudioTracks()[0];
  const settings = videoTrack ? videoTrack.getSettings() : {};
  const audioSettings = audioTrack ? audioTrack.getSettings() : {};
  const recorderFormat = negotiateRecorderMimeType();

  const width = settings.width ?? 0;
  const height = settings.height ?? 0;
  const rawFps = settings.frameRate ?? 0;
  const frameRate = Math.round(rawFps * 10) / 10;

  const isTrue1080p =
    Math.min(width, height) >= 1080 && Math.max(width, height) >= 1920;
  const isTrue30Fps = frameRate >= 28.5 && frameRate <= 31.5;
  const isVertical9by16 =
    height > width && Math.abs(width / height - 9 / 16) < 0.04;

  let aspectRatioLabel = 'অজানা';
  if (width > 0 && height > 0) {
    const ratio = width / height;
    if (Math.abs(ratio - 9 / 16) < 0.04) aspectRatioLabel = '9:16 (Vertical)';
    else if (Math.abs(ratio - 16 / 9) < 0.04) aspectRatioLabel = '16:9 (Landscape)';
    else if (Math.abs(ratio - 4 / 3) < 0.04) aspectRatioLabel = '4:3';
    else if (Math.abs(ratio - 3 / 4) < 0.04) aspectRatioLabel = '3:4';
    else aspectRatioLabel = `${width}:${height}`;
  }

  const warnings: string[] = [];

  if (!isTrue1080p) {
    warnings.push(
      `এই ক্যামেরাটি সত্যিকারের 1080p আউটপুট দিতে পারেনি। বর্তমান হার্ডওয়্যার রেজোলিউশন: ${width}×${height}।`
    );
  }

  if (!isTrue30Fps) {
    warnings.push(
      frameRate > 0
        ? `এই ক্যামেরাটি ঠিক 30 FPS দিতে পারেনি (বর্তমান: ${frameRate} FPS)।`
        : 'হার্ডওয়্যার থেকে সঠিক FPS তথ্য পাওয়া যায়নি।'
    );
  }

  if (width > height) {
    warnings.push(
      `ক্যামেরা সেন্সরটি ${width}×${height} ল্যান্ডস্কেপ ফ্রেম দিচ্ছে; সত্যিকারের 9:16 (1080×1920) পেতে মোবাইলটি পোর্ট্রেট মোডে ধরুন।`
    );
  }

  if (!recorderFormat.isMp4) {
    warnings.push(
      `এই ব্রাউজারটি সরাসরি MP4 রেকর্ডিং সমর্থন করে না, তাই আসল ${recorderFormat.fileExtension.toUpperCase()} ফরম্যাটে সেভ হবে।`
    );
  }

  if (!audioTrack) {
    warnings.push('মাইক্রোফোন অডিও পাওয়া যায়নি — শুধু ভিডিও রেকর্ড হবে।');
  }

  return {
    width,
    height,
    frameRate,
    aspectRatioLabel,
    isTrue1080p,
    isTrue30Fps,
    isVertical9by16,
    mimeType: recorderFormat.mimeType,
    isMp4: recorderFormat.isMp4,
    fileExtension: recorderFormat.fileExtension,
    deviceLabel: videoTrack?.label || 'প্রাইমারি ক্যামেরা',
    facingMode,
    audioActive: Boolean(audioTrack),
    audioSampleRate: audioSettings.sampleRate ?? null,
    warnings,
  };
}

export async function applyHardwareConstraints(
  track: MediaStreamTrack | null | undefined,
  capabilities: CameraCapabilitiesReport | null,
  settings: CameraSettingsState
): Promise<void> {
  if (!track || !capabilities) return;

  const advanced: ExtendedConstraintSet = {};

  // White balance auto
  if (settings.whiteBalanceAuto && capabilities.supportsAutoWhiteBalance) {
    advanced.whiteBalanceMode = 'continuous';
  }

  // Focus mode
  if (settings.focusMode === 'continuous' && capabilities.focusModes.includes('continuous')) {
    advanced.focusMode = 'continuous';
  } else if (settings.focusMode === 'manual' && capabilities.supportsManualFocus) {
    advanced.focusMode = 'manual';
    advanced.focusDistance = clamp(
      settings.focusDistance,
      capabilities.focusDistance.min,
      capabilities.focusDistance.max
    );
  } else if (settings.focusMode === 'locked') {
    if (capabilities.focusModes.includes('manual') && capabilities.focusDistance.supported) {
      advanced.focusMode = 'manual';
      advanced.focusDistance = clamp(
        settings.focusDistance,
        capabilities.focusDistance.min,
        capabilities.focusDistance.max
      );
    } else if (capabilities.focusModes.includes('single-shot')) {
      advanced.focusMode = 'single-shot';
    }
  }

  // Exposure mode
  if (settings.exposureMode === 'continuous' && capabilities.supportsAutoExposure) {
    advanced.exposureMode = 'continuous';
    if (capabilities.exposureCompensation.supported) {
      advanced.exposureCompensation = clamp(
        settings.exposureCompensation,
        capabilities.exposureCompensation.min,
        capabilities.exposureCompensation.max
      );
    }
  } else if (settings.exposureMode === 'manual') {
    if (capabilities.exposureModes.includes('manual')) {
      advanced.exposureMode = 'manual';
      if (capabilities.exposureTime.supported) {
        advanced.exposureTime = clamp(
          settings.exposureTime,
          capabilities.exposureTime.min,
          capabilities.exposureTime.max
        );
      }
      if (capabilities.iso.supported) {
        advanced.iso = clamp(settings.iso, capabilities.iso.min, capabilities.iso.max);
      }
    } else if (capabilities.exposureCompensation.supported) {
      advanced.exposureCompensation = clamp(
        settings.exposureCompensation,
        capabilities.exposureCompensation.min,
        capabilities.exposureCompensation.max
      );
    }
  }

  // Zoom
  if (capabilities.zoom.supported) {
    advanced.zoom = clamp(settings.zoom, capabilities.zoom.min, capabilities.zoom.max);
  }

  // Torch
  if (capabilities.supportsTorch) {
    advanced.torch = settings.torch;
  }

  // Stabilization if browser supports it
  if (capabilities.supportsStabilization) {
    advanced.videoStabilization = settings.stabilizationEnabled;
  }

  if (Object.keys(advanced).length === 0) return;

  try {
    await track.applyConstraints({
      advanced: [advanced as MediaTrackConstraintSet],
    });
  } catch {
    // Some Android drivers reject combined constraints; apply individually so supported ones still take effect
    for (const [key, val] of Object.entries(advanced)) {
      try {
        await track.applyConstraints({
          advanced: [{ [key]: val } as MediaTrackConstraintSet],
        });
      } catch {
        // Ignore unsupported single constraint on specific hardware
      }
    }
  }
}

export async function triggerTapToFocus(
  track: MediaStreamTrack | null | undefined,
  capabilities: CameraCapabilitiesReport | null,
  normX: number,
  normY: number,
  mode: FocusModeType
): Promise<void> {
  if (!track || !capabilities) return;
  const x = clamp(normX, 0, 1);
  const y = clamp(normY, 0, 1);

  const constraint: ExtendedConstraintSet = {
    pointsOfInterest: [{ x, y }],
  };

  if (mode === 'locked' || capabilities.focusModes.includes('single-shot')) {
    constraint.focusMode = 'single-shot';
  } else if (capabilities.focusModes.includes('continuous')) {
    constraint.focusMode = 'continuous';
  }

  try {
    await track.applyConstraints({
      advanced: [constraint as MediaTrackConstraintSet],
    });
  } catch {
    // Tap-to-focus pointsOfInterest is optional on some webcams
  }
}

export function setFocusModeHelper(
  mode: FocusModeType,
  exposureMode: ExposureModeType
): { focusMode: FocusModeType; exposureMode: ExposureModeType } {
  return { focusMode: mode, exposureMode };
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}
