export interface NativeVoice {
  status(): Promise<{ available: boolean; engine: string; maxSeconds: number }>;
  start(id: string, sdp: string): Promise<{ sdp: string }>;
  stop(id: string): Promise<void>;
  isActive(id: string): Promise<boolean>;
}
