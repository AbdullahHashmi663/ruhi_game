import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { RoomMember } from '../types';
import { apiFetch } from '../lib/api';

const FALLBACK_ICE: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

interface Peer {
  pc: RTCPeerConnection;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  remoteTracks: Map<string, MediaStreamTrack>;
}

/**
 * Mesh WebRTC using the "perfect negotiation" pattern:
 * - either side may (re)negotiate at any time via onnegotiationneeded,
 * - offer collisions are resolved by a fixed polite/impolite role per pair,
 * - ICE candidates arriving before the remote description are queued.
 * Streams live as long as the room does: switching games never touches them.
 */
export function useWebRTC(socket: Socket | null, roomCode: string | null, myUserId: number | null, members: RoomMember[]) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<number, MediaStream>>({});
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [peersEpoch, setPeersEpoch] = useState(0);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<number, Peer>>(new Map());
  const iceServersRef = useRef<RTCIceServer[]>(FALLBACK_ICE);
  const mediaStateRef = useRef({ micOn: false, camOn: false });

  // Fetch STUN/TURN config (TURN credentials are short-lived and per-user).
  useEffect(() => {
    if (!roomCode) return;
    apiFetch<{ iceServers: RTCIceServer[] }>('/api/ice-servers')
      .then((d) => {
        if (d.iceServers?.length) iceServersRef.current = d.iceServers;
      })
      .catch(() => {});
  }, [roomCode]);

  const publishMediaState = useCallback(
    (next: { micOn: boolean; camOn: boolean }) => {
      mediaStateRef.current = next;
      setMicOn(next.micOn);
      setCamOn(next.camOn);
      socket?.emit('webrtc:media-state', next);
    },
    [socket]
  );

  const dropRemote = useCallback((userId: number) => {
    setRemoteStreams((prev) => {
      if (!(userId in prev)) return prev;
      const next = { ...prev };
      delete next[userId];
      return next;
    });
  }, []);

  const closePeer = useCallback(
    (userId: number) => {
      const peer = peersRef.current.get(userId);
      if (peer) {
        peer.pc.onicecandidate = null;
        peer.pc.ontrack = null;
        peer.pc.onnegotiationneeded = null;
        peer.pc.oniceconnectionstatechange = null;
        peer.pc.close();
        peersRef.current.delete(userId);
      }
      dropRemote(userId);
    },
    [dropRemote]
  );

  const closeAllPeers = useCallback(() => {
    for (const id of [...peersRef.current.keys()]) closePeer(id);
  }, [closePeer]);

  const getOrCreatePeer = useCallback(
    (targetUserId: number): Peer | null => {
      if (!socket || myUserId === null || targetUserId === myUserId) return null;
      const existing = peersRef.current.get(targetUserId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });
      const peer: Peer = {
        pc,
        polite: myUserId > targetUserId,
        makingOffer: false,
        ignoreOffer: false,
        pendingCandidates: [],
        remoteTracks: new Map(),
      };
      peersRef.current.set(targetUserId, peer);

      const stream = localStreamRef.current;
      stream?.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.onnegotiationneeded = async () => {
        try {
          peer.makingOffer = true;
          await pc.setLocalDescription();
          socket.emit('webrtc:description', { targetUserId, description: pc.localDescription });
        } catch {
          // A newer negotiation superseded this one.
        } finally {
          peer.makingOffer = false;
        }
      };

      pc.onicecandidate = (e) => {
        if (e.candidate) socket.emit('webrtc:ice-candidate', { targetUserId, candidate: e.candidate.toJSON() });
      };

      pc.ontrack = (e) => {
        const track = e.track;
        peer.remoteTracks.set(track.id, track);
        const publish = () => {
          if (peersRef.current.get(targetUserId) !== peer) return;
          const live = [...peer.remoteTracks.values()].filter((t) => t.readyState === 'live');
          setRemoteStreams((prev) => ({ ...prev, [targetUserId]: new MediaStream(live) }));
        };
        track.onunmute = publish;
        track.onended = () => {
          peer.remoteTracks.delete(track.id);
          publish();
        };
        publish();
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed') pc.restartIce();
      };

      return peer;
    },
    [myUserId, socket]
  );

  // Put a local track on every connection, reusing an idle transceiver of the same kind when possible
  // so turning the camera off/on doesn't keep growing the SDP.
  const attachTrackToPeers = useCallback((track: MediaStreamTrack, stream: MediaStream) => {
    for (const { pc } of peersRef.current.values()) {
      const idle = pc
        .getTransceivers()
        .find((t) => t.currentDirection !== 'stopped' && t.receiver.track.kind === track.kind && !t.sender.track);
      if (idle) {
        idle.sender.replaceTrack(track).catch(() => {});
        idle.sender.setStreams?.(stream);
        if (idle.direction === 'recvonly' || idle.direction === 'inactive') idle.direction = 'sendrecv';
      } else if (!pc.getSenders().some((s) => s.track === track)) {
        pc.addTrack(track, stream);
      }
    }
  }, []);

  const detachTrackFromPeers = useCallback((track: MediaStreamTrack) => {
    for (const { pc } of peersRef.current.values()) {
      pc.getSenders()
        .filter((s) => s.track === track)
        .forEach((s) => s.replaceTrack(null).catch(() => {}));
    }
  }, []);

  const setLocal = useCallback((tracks: MediaStreamTrack[]) => {
    const stream = tracks.length ? new MediaStream(tracks) : null;
    localStreamRef.current = stream;
    setLocalStream(stream);
    return stream;
  }, []);

  const stopLocalMedia = useCallback(() => {
    const stream = localStreamRef.current;
    if (stream) {
      stream.getTracks().forEach((t) => {
        detachTrackFromPeers(t);
        t.stop();
      });
    }
    setLocal([]);
    publishMediaState({ micOn: false, camOn: false });
  }, [detachTrackFromPeers, publishMediaState, setLocal]);

  const toggleMic = useCallback(async () => {
    setMediaError(null);
    const { micOn: wasOn, camOn: cam } = mediaStateRef.current;
    const stream = localStreamRef.current;
    const audio = stream?.getAudioTracks()[0];
    if (wasOn) {
      // Mute instantly without renegotiating.
      if (audio) audio.enabled = false;
      if (!cam) return stopLocalMedia();
      return publishMediaState({ micOn: false, camOn: cam });
    }
    try {
      if (audio) {
        audio.enabled = true;
      } else {
        const fresh = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        const track = fresh.getAudioTracks()[0];
        const next = setLocal([...(stream?.getTracks() || []), track])!;
        attachTrackToPeers(track, next);
      }
      publishMediaState({ micOn: true, camOn: cam });
      setPeersEpoch((n) => n + 1);
    } catch (err: any) {
      setMediaError(err?.message || 'Microphone permission denied or unavailable.');
    }
  }, [attachTrackToPeers, publishMediaState, setLocal, stopLocalMedia]);

  const toggleCam = useCallback(async () => {
    setMediaError(null);
    const { micOn: mic, camOn: wasOn } = mediaStateRef.current;
    const stream = localStreamRef.current;
    if (wasOn) {
      // Stop the camera (turns the hardware light off on phones) instead of just disabling it.
      const remaining = (stream?.getTracks() || []).filter((t) => {
        if (t.kind !== 'video') return true;
        detachTrackFromPeers(t);
        t.stop();
        return false;
      });
      if (!mic) return stopLocalMedia();
      setLocal(remaining);
      return publishMediaState({ micOn: mic, camOn: false });
    }
    try {
      const fresh = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 }, facingMode: 'user' },
      });
      const track = fresh.getVideoTracks()[0];
      track.contentHint = 'motion';
      const next = setLocal([...(stream?.getTracks() || []), track])!;
      attachTrackToPeers(track, next);
      publishMediaState({ micOn: mic, camOn: true });
      setPeersEpoch((n) => n + 1);
    } catch (err: any) {
      setMediaError(err?.message || 'Camera permission denied or unavailable.');
    }
  }, [attachTrackToPeers, detachTrackFromPeers, publishMediaState, setLocal, stopLocalMedia]);

  /**
   * Called after every successful room join (first join and auto-rejoin after reconnect):
   * the server has just told everyone else to drop their old connection to us, so we do the same
   * and re-announce our mic/cam state.
   */
  const resetPeers = useCallback(() => {
    closeAllPeers();
    socket?.emit('webrtc:media-state', mediaStateRef.current);
    setPeersEpoch((n) => n + 1);
  }, [closeAllPeers, socket]);

  // While we're sending media, keep a connection to every connected member; drop departed ones.
  const memberKey = members
    .filter((m) => m.connected !== false)
    .map((m) => m.id)
    .sort((a, b) => a - b)
    .join(',');
  useEffect(() => {
    if (!roomCode) return;
    const present = new Set(memberKey ? memberKey.split(',').map(Number) : []);
    for (const id of [...peersRef.current.keys()]) {
      if (!present.has(id)) closePeer(id);
    }
    if (!localStreamRef.current) return;
    present.forEach((id) => {
      if (id !== myUserId) getOrCreatePeer(id);
    });
  }, [closePeer, getOrCreatePeer, memberKey, myUserId, peersEpoch, roomCode]);

  // Signaling
  useEffect(() => {
    if (!socket || !roomCode) return;

    const flushCandidates = async (peer: Peer) => {
      const queued = peer.pendingCandidates.splice(0);
      for (const c of queued) {
        try {
          await peer.pc.addIceCandidate(c);
        } catch {
          // Candidate belonged to an abandoned negotiation.
        }
      }
    };

    const onDescription = async ({ fromUserId, description }: { fromUserId: number; description: RTCSessionDescriptionInit }) => {
      const peer = getOrCreatePeer(fromUserId);
      if (!peer) return;
      const { pc } = peer;
      try {
        const collision = description.type === 'offer' && (peer.makingOffer || pc.signalingState !== 'stable');
        peer.ignoreOffer = !peer.polite && collision;
        if (peer.ignoreOffer) return;

        await pc.setRemoteDescription(description); // implicit rollback when polite
        await flushCandidates(peer);
        if (description.type === 'offer') {
          await pc.setLocalDescription();
          socket.emit('webrtc:description', { targetUserId: fromUserId, description: pc.localDescription });
        }
      } catch {
        // Stale description from a connection we've since replaced.
      }
    };

    const onIce = async ({ fromUserId, candidate }: { fromUserId: number; candidate: RTCIceCandidateInit }) => {
      const peer = peersRef.current.get(fromUserId);
      if (!peer) return;
      if (!peer.pc.remoteDescription) {
        peer.pendingCandidates.push(candidate);
        return;
      }
      try {
        await peer.pc.addIceCandidate(candidate);
      } catch {
        if (!peer.ignoreOffer) peer.pendingCandidates.push(candidate);
      }
    };

    // Someone (re)joined: their old connection is dead, so start fresh.
    const onPeerJoined = ({ userId }: { userId: number }) => {
      if (userId === myUserId) return;
      closePeer(userId);
      if (localStreamRef.current) getOrCreatePeer(userId);
    };

    const onPeerLeft = ({ userId }: { userId: number }) => closePeer(userId);

    socket.on('webrtc:description', onDescription);
    socket.on('webrtc:ice-candidate', onIce);
    socket.on('webrtc:peer-joined', onPeerJoined);
    socket.on('webrtc:peer-left', onPeerLeft);

    return () => {
      socket.off('webrtc:description', onDescription);
      socket.off('webrtc:ice-candidate', onIce);
      socket.off('webrtc:peer-joined', onPeerJoined);
      socket.off('webrtc:peer-left', onPeerLeft);
    };
  }, [closePeer, getOrCreatePeer, myUserId, roomCode, socket]);

  // Tear down only when leaving the room completely (never when switching games).
  useEffect(() => {
    if (!roomCode) {
      closeAllPeers();
      stopLocalMedia();
    }
  }, [closeAllPeers, roomCode, stopLocalMedia]);

  useEffect(() => {
    return () => {
      for (const { pc } of peersRef.current.values()) pc.close();
      peersRef.current.clear();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return {
    localStream,
    remoteStreams,
    micOn,
    camOn,
    mediaError,
    toggleMic,
    toggleCam,
    stopLocalMedia,
    resetPeers,
  };
}
