import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export const getSocket = (userId?: string) => {
  if (!socket) {
    socket = io({
      autoConnect: false,
    });
  }
  
  if (userId && !socket.connected) {
    socket.connect();
    socket.emit('join', userId);
  }
  
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
