import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, Maximize2, Minimize2 } from 'lucide-react';
import { useStore } from '../store';
import { getSocket } from '../lib/socket';

interface CallOverlayProps {
  otherUser: any;
  callType: 'voice' | 'video';
  isIncoming: boolean;
  onClose: () => void;
}

export default function CallOverlay({ otherUser, callType, isIncoming, onClose }: CallOverlayProps) {
  const { user } = useStore();
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(callType === 'voice');
  const [callStatus, setCallStatus] = useState(isIncoming ? 'incoming' : 'calling');
  const socket = getSocket(user?.uid);
  
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnection = useRef<RTCPeerConnection | null>(null);

  useEffect(() => {
    if (!isIncoming) {
      startCall();
    }

    socket.on('answer-made', async (data: any) => {
      await peerConnection.current?.setRemoteDescription(new RTCSessionDescription(data.answer));
      setCallStatus('connected');
    });

    socket.on('ice-candidate', async (data: any) => {
      if (data.candidate) {
        await peerConnection.current?.addIceCandidate(new RTCIceCandidate(data.candidate));
      }
    });

    socket.on('call-ended', () => {
      cleanup();
      onClose();
    });

    return () => {
      socket.off('answer-made');
      socket.off('ice-candidate');
      socket.off('call-ended');
      cleanup();
    };
  }, []);

  const cleanup = () => {
    peerConnection.current?.close();
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
  };

  const startCall = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ 
      video: callType === 'video', 
      audio: true 
    });
    if (localVideoRef.current) localVideoRef.current.srcObject = stream;

    peerConnection.current = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    stream.getTracks().forEach(track => peerConnection.current?.addTrack(track, stream));

    peerConnection.current.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('ice-candidate', { to: otherUser.uid, candidate: event.candidate });
      }
    };

    peerConnection.current.ontrack = (event) => {
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = event.streams[0];
    };

    const offer = await peerConnection.current.createOffer();
    await peerConnection.current.setLocalDescription(offer);

    socket.emit('call-user', {
      to: otherUser.uid,
      offer,
      from: user?.uid,
      name: user?.displayName,
      type: callType
    });
  };

  const handleAccept = async () => {
    setCallStatus('connected');
    // In a real app, you'd handle the 'offer' passed from props if it was stored
    onClose(); // Stub: Real WebRTC negotiation would continue here
  };

  const handleEndCall = () => {
    socket.emit('end-call', { to: otherUser.uid });
    cleanup();
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-[100] bg-gray-900 flex flex-col text-white"
    >
      {/* Video Streams */}
      <div className="flex-1 relative bg-black overflow-hidden">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
        <div className="absolute top-6 right-6 w-32 h-44 bg-gray-800 rounded-2xl overflow-hidden shadow-2xl border-2 border-white/20">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover scale-x-[-1]"
          />
        </div>

        {/* User Info Overlay (when calling/waiting) */}
        {callStatus !== 'connected' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900/60 backdrop-blur-md">
            <img 
              src={otherUser.photoURL} 
              alt={otherUser.displayName} 
              className="w-32 h-32 rounded-3xl border-4 border-white/20 mb-6"
            />
            <h2 className="text-2xl font-bold">{otherUser.displayName}</h2>
            <p className="text-white/60 mt-2 capitalize">{callStatus}...</p>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-10 pb-16 bg-gradient-to-t from-black/80 to-transparent flex flex-col items-center gap-8">
        <div className="flex items-center gap-8">
          <button 
            onClick={() => setIsMuted(!isMuted)}
            className={`p-5 rounded-full transition-all ${isMuted ? 'bg-white text-gray-900' : 'bg-white/10 hover:bg-white/20'}`}
          >
            {isMuted ? <MicOff size={28} /> : <Mic size={28} />}
          </button>
          
          {callStatus === 'incoming' ? (
            <>
              <button 
                onClick={handleAccept}
                className="p-6 bg-primary rounded-full shadow-xl shadow-primary/30 hover:scale-110 active:scale-95 transition-all"
              >
                <Phone size={32} />
              </button>
              <button 
                onClick={handleEndCall}
                className="p-5 bg-red-500 rounded-full shadow-xl shadow-red-500/30 hover:scale-110 active:scale-95 transition-all"
              >
                <PhoneOff size={28} />
              </button>
            </>
          ) : (
            <button 
              onClick={handleEndCall}
              className="p-6 bg-red-500 rounded-full shadow-xl shadow-red-500/30 hover:scale-110 active:scale-95 transition-all"
            >
              <PhoneOff size={32} />
            </button>
          )}

          <button 
            onClick={() => setIsVideoOff(!isVideoOff)}
            className={`p-5 rounded-full transition-all ${isVideoOff ? 'bg-white text-gray-900' : 'bg-white/10 hover:bg-white/20'}`}
          >
            {isVideoOff ? <VideoOff size={28} /> : <Video size={28} />}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
