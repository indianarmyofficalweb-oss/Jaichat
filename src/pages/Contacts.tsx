import { useState, useEffect } from 'react';
import { collection, query, getDocs, where, addDoc, serverTimestamp, setDoc, doc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useStore } from '../store';
import { useNavigate } from 'react-router-dom';
import { Search, UserPlus, MessageCircle, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';

interface RemoteUser {
  uid: string;
  displayName: string;
  photoURL: string;
  status: string;
}

export default function Contacts() {
  const { user } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<RemoteUser[]>([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    try {
      const q = query(collection(db, 'users'), where('uid', '!=', user?.uid));
      const snapshot = await getDocs(q);
      const results = snapshot.docs
        .map(doc => doc.data() as RemoteUser)
        .filter(u => u.displayName.toLowerCase().includes(searchQuery.toLowerCase()));
      setUsers(results);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'users');
    } finally {
      setLoading(false);
    }
  };

  const startChat = async (otherUser: RemoteUser) => {
    if (!user) return;
    
    try {
      const chatId = [user.uid, otherUser.uid].sort().join('_');
      const chatRef = doc(db, 'chats', chatId);
      
      await setDoc(chatRef, {
        participants: [user.uid, otherUser.uid],
        updatedAt: serverTimestamp()
      }, { merge: true });

      navigate(`/chat/${chatId}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'chats');
    }
  };

  return (
    <div className="bg-white min-h-full">
      <div className="p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Search users by name..."
            className="w-full bg-gray-100 border-0 rounded-xl py-3 pl-10 pr-4 focus:ring-2 focus:ring-primary/50"
          />
        </div>
      </div>

      <div className="divide-y divide-gray-100">
        <div className="p-4 flex items-center gap-4 hover:bg-gray-50 cursor-pointer">
          <div className="w-12 h-12 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center">
            <UserPlus size={24} />
          </div>
          <span className="font-bold flex-1 text-gray-900">New Friends</span>
        </div>
        <div className="p-4 flex items-center gap-4 hover:bg-gray-50 cursor-pointer">
          <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center">
            <MapPin size={24} />
          </div>
          <span className="font-bold flex-1 text-gray-900">People Nearby</span>
        </div>
      </div>

      <div className="p-4 bg-gray-50 uppercase text-[10px] font-bold text-gray-400 tracking-wider">
        Search Results
      </div>

      <div className="divide-y divide-gray-100">
        {users.map((u) => (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            key={u.uid} 
            className="p-4 flex items-center gap-4"
          >
            <img src={u.photoURL} alt={u.displayName} className="w-12 h-12 rounded-xl" />
            <div className="flex-1">
              <h4 className="font-bold text-gray-900">{u.displayName}</h4>
              <p className="text-xs text-gray-400 truncate max-w-[200px]">{u.status}</p>
            </div>
            <button 
              onClick={() => startChat(u)}
              className="p-2 text-primary hover:bg-primary/10 rounded-full transition-colors"
            >
              <MessageCircle size={22} />
            </button>
          </motion.div>
        ))}
        {users.length === 0 && searchQuery && !loading && (
          <div className="p-8 text-center text-gray-400">
            No users found matching "{searchQuery}"
          </div>
        )}
        {loading && (
          <div className="p-8 text-center text-gray-400 animate-pulse font-medium">
            Searching for friends...
          </div>
        )}
      </div>
    </div>
  );
}
