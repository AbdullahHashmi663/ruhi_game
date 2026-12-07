import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, Minimize2, Maximize2, PhoneOff } from 'lucide-react';
import type { RoomMember, User } from '../types';

function StreamTile({
  stream,
  label,
  avatarColor,
  muted,
  camOn,
  micOn,
  reconnecting,
}: {
  stream: MediaStream | null;
  label: string;
  avatarColor: string;
  muted?: boolean;
  camOn: boolean;
  micOn: boolean;
  reconnecting?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream) {
      el.srcObject = stream;
    } else {
      el.srcObject = null;
    }
  }, [stream]);

  const hasLiveVideo = Boolean(stream && camOn && stream.getVideoTracks().some((t) => t.enabled && t.readyState === 'live'));

  return (
    <div className="relative w-32 h-24 sm:w-40 sm:h-28 rounded-xl overflow-hidden bg-[#131624] border border-white/10 flex items-center justify-center shrink-0">
      {stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          className={`w-full h-full object-cover ${hasLiveVideo ? 'opacity-100' : 'opacity-0 absolute'}`}
        />
      )}
      {!hasLiveVideo && (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-white text-sm"
          style={{ backgroundColor: avatarColor }}
        >
          {label.slice(0, 2).toUpperCase()}
        </div>
      )}
      {reconnecting && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-[11px] font-semibold text-[#F5B749]" role="status">
          Reconnecting…
        </div>
      )}
      <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1 bg-black/55 backdrop-blur-sm px-2 py-0.5 rounded-md text-[11px] text-white">
        <span className="truncate">{label}</span>
        <span className="flex items-center gap-1 shrink-0">
          {micOn ? <Mic className="w-3 h-3 text-[#4FD1A5]" /> : <MicOff className="w-3 h-3 text-[#F25F70]" />}
        </span>
      </div>
    </div>
  );
}

type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
const CORNER_KEY = 'duoplay:pipCorner';
const CORNER_CLASSES: Record<Corner, string> = {
  'top-left': 'top-20 left-3',
  'top-right': 'top-20 right-3',
  'bottom-left': 'bottom-3 left-3',
  'bottom-right': 'bottom-3 right-3',
};

interface Props {
  user: User;
  members: RoomMember[];
  localStream: MediaStream | null;
  remoteStreams: Record<number, MediaStream>;
  micOn: boolean;
  camOn: boolean;
  mediaError: string | null;
  onToggleMic: () => void;
  onToggleCam: () => void;
  onStopMedia: () => void;
}

export function VideoCallPiP({
  user,
  members,
  localStream,
  remoteStreams,
  micOn,
  camOn,
  mediaError,
  onToggleMic,
  onToggleCam,
  onStopMedia,
}: Props) {
  const [minimized, setMinimized] = useState(() => window.innerWidth < 640);
  const [corner, setCorner] = useState<Corner>(() => (localStorage.getItem(CORNER_KEY) as Corner) || 'bottom-right');
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const grab = useRef({ dx: 0, dy: 0 });

  const others = members.filter((m) => m.id !== user.id);

  // Drag by the header; on release snap to the nearest corner so it never covers the board center.
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect) return;
    grab.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
    setDrag({ x: rect.left, y: rect.top });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (drag) setDrag({ x: e.clientX - grab.current.dx, y: e.clientY - grab.current.dy });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag) return;
    const vertical = e.clientY < window.innerHeight / 2 ? 'top' : 'bottom';
    const horizontal = e.clientX < window.innerWidth / 2 ? 'left' : 'right';
    const next = `${vertical}-${horizontal}` as Corner;
    setCorner(next);
    localStorage.setItem(CORNER_KEY, next);
    setDrag(null);
  };

  return (
    <div
      ref={boxRef}
      role="region"
      aria-label="Video call"
      className={`fixed z-40 max-w-[calc(100vw-1.5rem)] bg-[#1C2035]/95 backdrop-blur-md border border-white/12 rounded-2xl shadow-2xl p-2.5 ${
        drag ? '' : `${CORNER_CLASSES[corner]} transition-all`
      }`}
      style={drag ? { left: drag.x, top: drag.y } : undefined}
    >
      <div
        className="flex items-center justify-between gap-2 mb-2 px-1 cursor-grab active:cursor-grabbing touch-none select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-[#F5F3EE]">
          <span className={`w-2 h-2 rounded-full ${micOn || camOn ? 'bg-[#4FD1A5] animate-pulse' : 'bg-[#9CA3BF]/50'}`} />
          <span>Live Call ({members.length})</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMic}
            title={micOn ? 'Mute Mic' : 'Turn Mic On'}
            aria-label={micOn ? 'Mute microphone' : 'Turn microphone on'}
            aria-pressed={micOn}
            className={`p-1.5 rounded-lg transition cursor-pointer ${
              micOn ? 'bg-[#4FD1A5]/20 text-[#4FD1A5]' : 'bg-white/5 text-[#9CA3BF] hover:text-white'
            }`}
          >
            {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onToggleCam}
            title={camOn ? 'Turn Camera Off' : 'Turn Camera On'}
            aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
            aria-pressed={camOn}
            className={`p-1.5 rounded-lg transition cursor-pointer ${
              camOn ? 'bg-[#F25F70]/20 text-[#F25F70]' : 'bg-white/5 text-[#9CA3BF] hover:text-white'
            }`}
          >
            {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          </button>
          {(micOn || camOn) && (
            <button
              type="button"
              onClick={onStopMedia}
              title="Leave Voice/Video"
              aria-label="Leave voice and video"
              className="p-1.5 rounded-lg bg-[#F25F70] text-white hover:bg-[#d94d5e] transition cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMinimized((v) => !v)}
            title={minimized ? 'Expand Video' : 'Minimize Video'}
            aria-label={minimized ? 'Expand video' : 'Minimize video'}
            className="p-1.5 rounded-lg bg-white/5 text-[#9CA3BF] hover:text-white transition cursor-pointer"
          >
            {minimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mediaError && <div className="text-[11px] text-[#F25F70] px-1 mb-2">{mediaError}</div>}

      {!minimized && (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <StreamTile
            stream={localStream}
            label={`${user.display_name} (You)`}
            avatarColor={user.avatar_color}
            muted
            camOn={camOn}
            micOn={micOn}
          />
          {others.map((peer) => (
            <StreamTile
              key={peer.id}
              stream={remoteStreams[peer.id] || null}
              label={peer.display_name}
              avatarColor={peer.avatar_color}
              camOn={peer.camOn}
              micOn={peer.micOn}
              reconnecting={peer.connected === false}
            />
          ))}
          {others.length === 0 && (
            <div className="text-xs text-[#9CA3BF] px-3 py-2 max-w-[160px]">
              Invite your wife or a friend to see their live video here!
            </div>
          )}
        </div>
      )}
    </div>
  );
}
