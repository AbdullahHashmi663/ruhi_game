import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

/** One authenticated Socket.IO connection per signed-in user; Socket.IO handles reconnects. */
export function useSocket(userId: number | null) {
  const [socket, setSocket] = useState<Socket | null>(null);
  useEffect(() => {
    if (!userId) return;
    const s = io({ withCredentials: true });
    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [userId]);
  return socket;
}
