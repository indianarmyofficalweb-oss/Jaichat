import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useStore } from '../store';
import { motion } from 'framer-motion';
import { Heart, MessageCircle, Share2, Camera, User, Music } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

import { useNavigate } from 'react-router-dom';

interface Post {
  id: string;
  authorId: string;
  content: string;
  media?: string[];
  likes: string[];
  comments: number;
  createdAt: any;
  author?: any;
  song?: {
    title: string;
    artist: string;
  };
}

export default function Moments() {
  const navigate = useNavigate();
  const { user, profile } = useStore();
  const [posts, setPosts] = useState<Post[]>([]);
  const [showPostModal, setShowPostModal] = useState(false);
  const [newPostContent, setNewPostContent] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'moments'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const postData = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        author: {
          displayName: "Moments User",
          photoURL: "https://api.dicebear.com/7.x/avataaars/svg?seed=moment"
        }
      } as Post));
      setPosts(postData);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'moments');
    });
    return () => unsubscribe();
  }, []);

  const handlePost = async () => {
    if (!newPostContent.trim() || !user) return;
    try {
      await addDoc(collection(db, 'moments'), {
        authorId: user.uid,
        content: newPostContent,
        likes: [],
        comments: 0,
        createdAt: serverTimestamp(),
        privacy: 'friends'
      });
      setNewPostContent('');
      setShowPostModal(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'moments');
    }
  };

  return (
    <div className="bg-white min-h-full">
      {/* Cover Image */}
      <div className="relative h-64 bg-gray-200">
        <img 
          src="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&q=80&w=1000" 
          alt="Cover" 
          className="w-full h-full object-cover"
        />
        <div className="absolute -bottom-6 right-4 flex flex-col items-end gap-2">
          <div className="flex items-center gap-3">
             <span className="text-white font-bold drop-shadow-md text-lg mb-4">{profile?.displayName}</span>
             <img 
              src={profile?.photoURL} 
              alt="Profile" 
              className="w-20 h-20 rounded-2xl border-4 border-white shadow-lg"
            />
          </div>
        </div>
      </div>

      <div className="mt-12 px-2 space-y-6">
        {posts.map((post) => (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            key={post.id} 
            className="flex gap-4 p-3 border-b border-gray-100 last:border-0"
          >
            <img src={post.author?.photoURL} alt="Author" className="w-12 h-12 rounded-xl flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <h4 className="font-bold text-gray-900 leading-tight">{post.author?.displayName}</h4>
              <p className="text-[15px] text-gray-800 leading-normal">{post.content}</p>
              
              {post.song && (
                <div className="bg-primary/5 border border-primary/10 rounded-xl p-2 flex items-center gap-2">
                  <div className="w-8 h-8 bg-primary/20 rounded-lg flex items-center justify-center text-primary">
                    <Music size={14} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-primary truncate leading-tight">{post.song.title}</p>
                    <p className="text-[9px] text-gray-400 truncate leading-tight">{post.song.artist}</p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-6 pt-1">
                <button className="flex items-center gap-1.5 text-gray-500 hover:text-red-500 transition-colors">
                  <Heart size={18} />
                  <span className="text-xs font-medium">{post.likes.length || ''}</span>
                </button>
                <button className="flex items-center gap-1.5 text-gray-500 hover:text-primary transition-colors">
                  <MessageCircle size={18} />
                  <span className="text-xs font-medium">{post.comments || ''}</span>
                </button>
                <button className="flex items-center gap-1.5 text-gray-500 hover:text-blue-500 transition-colors">
                  <Share2 size={18} />
                </button>
              </div>
              
              <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">
                {post.createdAt?.toDate ? formatDistanceToNow(post.createdAt.toDate(), { addSuffix: true }) : 'just now'}
              </p>
            </div>
          </motion.div>
        ))}
      </div>

      <button 
        onClick={() => setShowPostModal(true)}
        className="fixed bottom-24 right-6 w-14 h-14 bg-primary text-white rounded-full shadow-xl shadow-primary/30 flex items-center justify-center hover:scale-110 active:scale-95 transition-all z-40"
      >
        <Camera size={26} />
      </button>

      {/* Post Modal */}
      {showPostModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowPostModal(false)} />
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="relative w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl"
          >
            <h3 className="text-xl font-bold mb-4">Post a Moment</h3>
            <textarea
              value={newPostContent}
              onChange={(e) => setNewPostContent(e.target.value)}
              placeholder="What's on your mind?"
              className="w-full h-32 bg-gray-50 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-primary/50 text-[15px] resize-none"
            />
            <div className="flex justify-end gap-3 mt-4">
              <button 
                onClick={() => navigate('/auto-trend-sound')}
                className="flex-1 py-2 bg-gradient-to-r from-primary/10 to-blue-500/10 text-primary border border-primary/20 rounded-full font-bold flex items-center justify-center gap-2 hover:from-primary/20 transition-all"
              >
                <Music size={16} /> AI Sound
              </button>
              <button 
                onClick={() => setShowPostModal(false)}
                className="px-6 py-2 rounded-full font-bold text-gray-500 hover:bg-gray-100 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handlePost}
                className="px-8 py-2 bg-primary text-white rounded-full font-bold hover:bg-primary-dark transition-colors shadow-lg shadow-primary/20"
              >
                Post
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
