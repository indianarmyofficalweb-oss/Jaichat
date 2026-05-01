import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useStore } from '../store';
import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { Sparkles } from 'lucide-react';
import AdBanner from '../components/AdBanner'; // Added AdBanner

interface Chat {
  id: string;
  participants: string[];
  lastMessage: {
    text: string;
    senderId: string;
    createdAt: any;
  } | null;
  updatedAt: any;
  otherUser?: any;
}

export default function ChatList() {
  const { user } = useStore();
  const [chats, setChats] = useState<Chat[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', user.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const chatData = await Promise.all(snapshot.docs.map(async (doc) => {
        const data = doc.data() as Chat;
        const otherUserId = data.participants.find(p => p !== user.uid);
        
        return { 
          id: doc.id,
          ...data,
          otherUser: {
            id: otherUserId,
            displayName: "Friendly User",
            photoURL: `https://api.dicebear.com/7.x/avataaars/svg?seed=${otherUserId}`
          }
        };
      }));
      setChats(chatData);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'chats');
    });

    return () => unsubscribe();
  }, [user]);

  return (
    <div className="bg-white min-h-full">
      <div className="px-4 pt-4">
        <AdBanner />
      </div>
      {chats.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center text-gray-400 mt-20">
          <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
          <p>No chats yet. Start a conversation with your contacts!</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100">
          {chats.map((chat) => (
            <motion.div
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              key={chat.id}
              onClick={() => navigate(`/chat/${chat.id}`)}
              className="flex items-center gap-4 p-4 hover:bg-gray-50 active:bg-gray-100 cursor-pointer transition-colors"
            >
              <div className="relative">
                <img
                  src={chat.otherUser?.photoURL}
                  alt={chat.otherUser?.displayName}
                  className="w-14 h-14 rounded-xl object-cover"
                />
                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-primary border-2 border-white rounded-full"></div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline mb-1">
                  <h3 className="font-bold text-gray-900 truncate">
                    {chat.otherUser?.displayName}
                  </h3>
                  <span className="text-[10px] text-gray-400 uppercase font-medium">
                    {chat.lastMessage?.createdAt ? formatDistanceToNow(new Date(chat.lastMessage.createdAt), { addSuffix: false }) : ''}
                  </span>
                </div>
                <p className="text-sm text-gray-500 truncate">
                  {chat.lastMessage?.text || 'No messages yet'}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* JaiGPT Floating Entry */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => navigate('/gpt')}
        className="fixed bottom-24 right-6 w-14 h-14 bg-gradient-to-tr from-primary to-blue-600 text-white rounded-2xl shadow-xl shadow-primary/20 flex items-center justify-center z-50 group"
      >
        <Sparkles size={24} className="group-hover:rotate-12 transition-transform" />
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 border-2 border-white rounded-full"></div>
      </motion.button>
    </div>
  );
}
