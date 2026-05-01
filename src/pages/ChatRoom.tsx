import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, updateDoc, getDoc, increment } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useStore } from '../store';
import { getSocket } from '../lib/socket';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, Send, Image, Mic, MoreVertical, CheckCheck, Sparkles, Video, Phone, Languages, Gift } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import CallOverlay from '../components/CallOverlay';

interface Message {
  id?: string;
  senderId: string;
  text: string;
  createdAt: any;
  status: 'sent' | 'delivered' | 'read';
  type?: 'text' | 'red-packet' | 'system';
  amount?: number;
  translation?: string;
}

export default function ChatRoom() {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const { user, profile } = useStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [otherUser, setOtherUser] = useState<any>(null);
  const [showCall, setShowCall] = useState<{ type: 'voice' | 'video', isIncoming: boolean } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const socket = getSocket(user?.uid);

  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isTranslating, setIsTranslating] = useState<string | null>(null);

  useEffect(() => {
    if (!chatId || !user) return;

    const q = query(
      collection(db, 'chats', chatId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message));
      setMessages(msgs);
      scrollToBottom();
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `chats/${chatId}/messages`);
    });

    const fetchOtherUser = async () => {
      const chatSnap = await getDoc(doc(db, 'chats', chatId));
      if (chatSnap.exists()) {
        const participants = chatSnap.data().participants;
        const otherId = participants.find((p: string) => p !== user.uid);
        const otherSnap = await getDoc(doc(db, 'users', otherId));
        if (otherSnap.exists()) {
          setOtherUser(otherSnap.data());
        }
      }
    };
    fetchOtherUser();

    socket.on('call-made', (data: any) => {
      if (data.from !== user?.uid) {
        setShowCall({ type: data.type, isIncoming: true });
      }
    });

    socket.on('user-typing', (data) => {
      if (data.from === otherUser?.uid) {
        setIsTyping(data.isTyping);
      }
    });

    return () => {
      unsubscribe();
      socket.off('call-made');
      socket.off('user-typing');
    };
  }, [chatId, user, otherUser?.uid]);

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSendMessage = async (textOverride?: string, type: 'text' | 'red-packet' = 'text', amount?: number) => {
    const textToSend = textOverride || inputText;
    if (!textToSend.trim() && type === 'text') return;
    if (!user || !chatId) return;

    const messageData: any = {
      senderId: user.uid,
      text: textToSend,
      status: 'sent',
      type,
      createdAt: new Date().toISOString(),
    };
    if (amount) messageData.amount = amount;

    setInputText('');
    setAiSuggestions([]);

    try {
      await addDoc(collection(db, 'chats', chatId, 'messages'), {
        ...messageData,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'chats', chatId), {
        lastMessage: messageData,
        updatedAt: serverTimestamp(),
      });

      if (otherUser?.uid) {
        socket.emit('send-message', {
          to: otherUser.uid,
          message: messageData
        });
      }

    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  const handleSendRedPacket = async () => {
    const amountStr = prompt("Enter amount to send in Red Packet:");
    if (!amountStr) return;
    const amount = Number(amountStr);
    if (isNaN(amount) || amount <= 0) return alert("Invalid amount");
    if ((profile?.walletBalance || 0) < amount) return alert("Insufficient balance");

    try {
      await updateDoc(doc(db, 'users', user!.uid), {
        walletBalance: increment(-amount)
      });
      await addDoc(collection(db, 'transactions'), {
        userId: user!.uid,
        type: 'send',
        amount,
        otherPartyId: otherUser.uid,
        status: 'completed',
        createdAt: serverTimestamp()
      });
      handleSendMessage(`Red Packet: ₹${amount}`, 'red-packet', amount);
    } catch (e) {
      console.error(e);
    }
  };

  const handleClaimRedPacket = async (msg: Message) => {
    if (msg.senderId === user!.uid) return;
    if (msg.status === 'read') return alert("Already claimed!");

    try {
      await updateDoc(doc(db, 'users', user!.uid), {
        walletBalance: increment(msg.amount!)
      });
      await addDoc(collection(db, 'transactions'), {
        userId: user!.uid,
        type: 'receive',
        amount: msg.amount!,
        otherPartyId: msg.senderId,
        status: 'completed',
        createdAt: serverTimestamp()
      });
      await updateDoc(doc(db, 'chats', chatId!, 'messages', msg.id!), {
        status: 'read'
      });
      alert(`Claimed ₹${msg.amount}!`);
    } catch (e) {
      console.error(e);
    }
  };

  const handleTranslate = async (msg: Message) => {
    if (isTranslating === msg.id) return;
    setIsTranslating(msg.id!);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const prompt = `Translate the following message into English. If it's already in English, translate it into Hindi.
      Message: ${msg.text}
      Return only the translated text.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });

      const translation = response.text || '';
      const updatedMessages = messages.map(m => m.id === msg.id ? { ...m, translation } : m);
      setMessages(updatedMessages);
    } catch (e) {
      console.error(e);
    } finally {
      setIsTranslating(null);
    }
  };

  const fetchAiSuggestions = async () => {
    if (messages.length === 0 || isGeneratingAi) return;
    setIsGeneratingAi(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const lastMessages = messages.slice(-5).map(m => `${m.senderId === user?.uid ? 'Me' : 'Them'}: ${m.text}`).join('\n');
      const prompt = `Based on the following chat context, suggest 3 short, friendly, and natural replies I could send. 
      Format: Return only the 3 suggestions separated by | and nothing else.
      Context:
      ${lastMessages}`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });

      const text = response.text || '';
      setAiSuggestions(text.split('|').map(s => s.trim()).filter(s => s.length > 0));
    } catch (error) {
      console.error("AI Error:", error);
    } finally {
      setIsGeneratingAi(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#EDEDED] relative">
      <AnimatePresence>
        {showCall && (
          <CallOverlay 
            otherUser={otherUser} 
            callType={showCall.type} 
            isIncoming={showCall.isIncoming}
            onClose={() => setShowCall(null)} 
          />
        )}
      </AnimatePresence>

      {/* Chat Header */}
      <div className="flex items-center gap-3 px-4 py-2 bg-gray-50 border-b border-gray-200 z-10">
        <button onClick={() => navigate('/chats')} className="p-1 -ml-1 hover:bg-gray-200 rounded-full">
          <ChevronLeft size={28} />
        </button>
        <div className="flex-1 flex items-center gap-3">
          <img 
            src={otherUser?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=placeholder`} 
            alt="User" 
            className="w-10 h-10 rounded-xl"
          />
          <div>
            <h2 className="font-bold text-gray-900 leading-tight">{otherUser?.displayName || 'Chat'}</h2>
            <p className="text-[10px] text-gray-500 font-medium">
              {isTyping ? 'Typing...' : (otherUser?.isOnline ? 'Online' : 'Last seen recently')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setShowCall({ type: 'voice', isIncoming: false })} className="p-2 text-gray-600 hover:text-primary">
            <Phone size={20} />
          </button>
          <button onClick={() => setShowCall({ type: 'video', isIncoming: false })} className="p-2 text-gray-600 hover:text-primary">
            <Video size={20} />
          </button>
          <button className="p-2 text-gray-600">
            <MoreVertical size={20} />
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.map((msg, idx) => {
          const isMe = msg.senderId === user?.uid;
          const isRedPacket = msg.type === 'red-packet';

          return (
            <div key={msg.id || idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2 shadow-sm relative group ${
                isMe ? 'bg-primary text-white rounded-tr-none' : 'bg-white text-gray-900 rounded-tl-none'
              } ${isRedPacket ? 'bg-orange-500 border-2 border-orange-400' : ''}`}>
                
                {isRedPacket ? (
                  <div className="flex flex-col items-center gap-2 py-2 cursor-pointer" onClick={() => handleClaimRedPacket(msg)}>
                    <Gift size={32} className="text-yellow-300" />
                    <p className="font-bold text-xs">{isMe ? `Sent Red Packet: ₹${msg.amount}` : `Red Packet Gift from ${otherUser?.displayName}`}</p>
                    <p className="text-[10px] opacity-80">{msg.status === 'read' ? 'Claimed' : (isMe ? 'Unclaimed' : 'Click to Claim!')}</p>
                  </div>
                ) : (
                  <>
                    <p className="text-[15px] leading-relaxed break-words">{msg.text}</p>
                    {msg.translation && (
                      <div className="mt-2 pt-2 border-t border-black/10 text-sm italic opacity-80">
                        {msg.translation}
                      </div>
                    )}
                  </>
                )}

                <div className={`flex items-center justify-end gap-1 mt-1 ${isMe ? 'text-white/70' : 'text-gray-400'}`}>
                  <span className="text-[10px]">
                    {msg.createdAt?.toDate ? msg.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>
                  {isMe && <CheckCheck size={12} />}
                </div>

                {!isRedPacket && (
                  <button 
                    onClick={() => handleTranslate(msg)}
                    className="absolute -right-8 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-primary opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Languages size={16} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
        <div ref={scrollRef} />
      </div>

      {/* AI Suggestions */}
      {aiSuggestions.length > 0 && (
        <div className="px-4 py-2 flex gap-2 overflow-x-auto whitespace-nowrap bg-transparent">
          {aiSuggestions.map((suggestion, idx) => (
            <button
              key={idx}
              onClick={() => { handleSendMessage(suggestion); }}
              className="bg-white/80 backdrop-blur border border-gray-200 px-3 py-1.5 rounded-full text-sm text-gray-700 hover:bg-white shadow-sm"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {/* Message Input */}
      <div className="bg-gray-50 border-t border-gray-200 p-4 pb-8 space-y-3">
        <div className="flex items-end gap-3">
          <button onClick={handleSendRedPacket} title="Send Red Packet" className="p-2 text-orange-500 hover:bg-orange-50 rounded-full transition-colors">
            <Gift size={24} />
          </button>
          <div className="flex-1 relative">
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSendMessage())}
              placeholder="Message..."
              className="w-full bg-white border border-gray-200 rounded-2xl px-4 py-2.5 max-h-32 focus:outline-none focus:ring-1 focus:ring-primary text-[15px] resize-none"
              rows={1}
            />
            {!inputText && (
              <button 
                onClick={fetchAiSuggestions}
                disabled={isGeneratingAi}
                className="absolute right-3 top-2.5 text-primary hover:scale-110 transition-transform disabled:opacity-50"
              >
                <Sparkles size={20} className={isGeneratingAi ? 'animate-pulse' : ''} />
              </button>
            )}
          </div>
          {inputText.trim() ? (
            <button 
              onClick={() => handleSendMessage()}
              className="p-3 bg-primary text-white rounded-full shadow-lg shadow-primary/20 transition-all hover:scale-105 active:scale-95"
            >
              <Send size={22} />
            </button>
          ) : (
            <button className="p-2 text-gray-500 hover:bg-gray-200 rounded-full transition-colors">
              <Image size={24} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
