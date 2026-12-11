export type FacingMode = 'environment' | 'user';

export type VideoQualityTier = 'high' | 'ultra' | 'balanced';

export type FocusModeType = 'continuous' | 'manual' | 'locked';
export type ExposureModeType = 'continuous' | 'manual';

export interface NumericRangeCapability {
  supported: boolean;
  min: number;
  max: number;
  step: number;
  current: number;
}

export interface CameraCapabilitiesReport {
  focusModes: string[];
  supportsAutoFocus: boolean;
  supportsManualFocus: boolean;
  supportsFocusLock: boolean;
  focusDistance: NumericRangeCapability;

  exposureModes: string[];
  supportsAutoExposure: boolean;
  supportsManualExposure: boolean;
  exposureCompensation: NumericRangeCapability;
  exposureTime: NumericRangeCapability;
  iso: NumericRangeCapability;

  zoom: NumericRangeCapability;
  supportsTorch: boolean;

  whiteBalanceModes: string[];
  supportsAutoWhiteBalance: boolean;

  supportsStabilization: boolean;
  stabilizationLabel: string;

  maxWidth: number;
  maxHeight: number;
  maxFrameRate: number;
}

export interface ActualStreamInfo {
  width: number;
  height: number;
  frameRate: number;
  aspectRatioLabel: string;
  isTrue1080p: boolean;
  isTrue30Fps: boolean;
  isVertical9by16: boolean;
  mimeType: string;
  isMp4: boolean;
  fileExtension: 'mp4' | 'webm';
  deviceLabel: string;
  facingMode: FacingMode;
  audioActive: boolean;
  audioSampleRate: number | null;
  warnings: string[];
}

export interface CameraSettingsState {
  facingMode: FacingMode;
  selectedDeviceId: string | null;
  qualityTier: VideoQualityTier;
  audioHighQuality: boolean;
  focusMode: FocusModeType;
  focusDistance: number;
  exposureMode: ExposureModeType;
  exposureCompensation: number;
  exposureTime: number;
  iso: number;
  zoom: number;
  torch: boolean;
  whiteBalanceAuto: boolean;
  stabilizationEnabled: boolean;
  showGrid: boolean;
  mirrorFrontPreview: boolean;
}

export interface CameraDeviceOption {
  deviceId: string;
  label: string;
  inferredFacing: FacingMode | 'unknown';
}

export interface RecordedVideoItem {
  id: string;
  filename: string;
  mimeType: string;
  createdAt: number;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  sizeBytes: number;
  facingMode: FacingMode;
  blob: Blob;
  thumbnailDataUrl?: string;
}
