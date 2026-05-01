import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, MessageCircle, Share2, Music, User, Flame, Play, SkipForward, Plus, X, Link as LinkIcon, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useStore } from '../store';

interface Reel {
  id: string;
  youtubeId: string;
  title: string;
  creator?: string;
  creatorName?: string;
  likes: string | number;
  comments?: string;
}

export default function Reels() {
  const navigate = useNavigate();
  const { user, profile } = useStore();
  const [reels, setReels] = useState<Reel[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newReelUrl, setNewReelUrl] = useState('');
  const [newReelTitle, setNewReelTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query(collection(db, 'reels'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as any;
      
      // If no reels in DB, use some fallbacks
      if (data.length === 0) {
        setReels([
          { id: '1', youtubeId: 'pS-fO909An0', title: 'Mountain Bliss 🏔️', creator: 'Adventurer', likes: '1.2M' },
          { id: '2', youtubeId: 'Dq6_7Z5Eru4', title: 'Pro Tech Setup 💻', creator: 'SetupWars', likes: '890K' },
          { id: '3', youtubeId: 'mYm1Xm6h2N0', title: 'Zen Morning 🧘', creator: 'YogaDaily', likes: '2.1M' },
          { id: '4', youtubeId: 'jNQXAC9IVRw', title: 'Street Food Magic 🥘', creator: 'FoodVlog', likes: '450K' }
        ]);
      } else {
        setReels(data);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const height = e.currentTarget.clientHeight;
    const scrollTop = e.currentTarget.scrollTop;
    const index = Math.round(scrollTop / height);
    if (index !== activeIndex) {
      setActiveIndex(index);
    }
  };

  const extractYouTubeId = (url: string) => {
    const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
    const match = url.match(regExp);
    if (match && match[7].length === 11) return match[7];
    
    // Check for shorts URL format
    const shortsMatch = url.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
    if (shortsMatch) return shortsMatch[1];
    
    return null;
  };

  const handleAddReel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newReelUrl || !newReelTitle) return;

    const youtubeId = extractYouTubeId(newReelUrl);
    if (!youtubeId) return alert("Invalid YouTube URL");

    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'reels'), {
        creatorId: user.uid,
        creatorName: profile?.displayName || 'User',
        youtubeId,
        title: newReelTitle,
        likes: 0,
        createdAt: serverTimestamp()
      });
      setShowAddModal(false);
      setNewReelUrl('');
      setNewReelTitle('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="h-full bg-black relative overflow-hidden flex flex-col">
      {/* Top Overlay */}
      <div className="absolute top-0 left-0 right-0 z-50 p-6 flex justify-between items-center bg-gradient-to-b from-black/60 to-transparent">
        <div className="flex items-center gap-2">
          <Flame className="text-orange-500 fill-current" size={20} />
          <span className="text-white font-bold text-lg tracking-tight">Trending</span>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/auto-trend-sound')}
            className="w-10 h-10 bg-gradient-to-r from-primary to-blue-600 backdrop-blur-md rounded-full flex items-center justify-center text-white shadow-lg animate-pulse"
            title="Auto Trend Sound"
          >
            <Music size={20} />
          </button>
          <button 
            onClick={() => setShowAddModal(true)}
            className="w-10 h-10 bg-white/10 backdrop-blur-md rounded-full flex items-center justify-center text-white"
          >
            <Plus size={20} />
          </button>
          <div className="flex gap-4">
            <button className="text-white/60 font-bold border-b-2 border-white pb-1">For You</button>
            <button className="text-white/40 font-bold pb-1 text-sm md:text-base">Following</button>
          </div>
        </div>
      </div>

      {/* Vertical Snap Scroll Container */}
      <div 
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto scroll-smooth snap-y snap-mandatory hide-scrollbar"
        style={{ height: 'calc(100vh - 80px)' }}
      >
        {reels.map((reel, idx) => (
          <div 
            key={reel.id} 
            className="h-full w-full snap-start relative bg-gray-900"
          >
            {/* YouTube Embed */}
            <iframe
              className="w-full h-full pointer-events-none"
              src={`https://www.youtube.com/embed/${reel.youtubeId}?autoplay=${activeIndex === idx ? 1 : 0}&controls=0&loop=1&playlist=${reel.youtubeId}&rel=0&modestbranding=1`}
              title={reel.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            />

            {/* Interaction Sidebar */}
            <div className="absolute right-4 bottom-32 z-40 flex flex-col gap-6 items-center">
              <div className="relative">
                <div className="w-12 h-12 rounded-full border-2 border-white overflow-hidden shadow-xl">
                  <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${reel.creator || reel.creatorName}`} alt="" />
                </div>
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-red-500 text-white rounded-full p-0.5">
                  <Flame size={12} />
                </div>
              </div>

              <button className="flex flex-col items-center group">
                <div className="p-3 bg-white/10 backdrop-blur-md rounded-full group-active:scale-90 transition-transform">
                  <Heart size={24} className="text-white" />
                </div>
                <span className="text-white text-[10px] font-bold mt-1 shadow-sm">{reel.likes}</span>
              </button>

              <button className="flex flex-col items-center group">
                <div className="p-3 bg-white/10 backdrop-blur-md rounded-full group-active:scale-90 transition-transform">
                  <MessageCircle size={24} className="text-white" />
                </div>
                <span className="text-white text-[10px] font-bold mt-1 shadow-sm">{reel.comments || 0}</span>
              </button>

              <button className="flex flex-col items-center group">
                <div className="p-3 bg-white/10 backdrop-blur-md rounded-full group-active:scale-90 transition-transform">
                  <Share2 size={24} className="text-white" />
                </div>
                <span className="text-white text-[10px] font-bold mt-1 shadow-sm">Share</span>
              </button>
            </div>

            {/* Reel Details Bottom */}
            <div className="absolute bottom-0 left-0 right-0 p-6 pt-20 bg-gradient-to-t from-black/80 via-black/40 to-transparent z-30">
              <div className="flex items-center gap-2 mb-2 text-white/90">
                <Music size={14} className="animate-pulse" />
                <span className="text-xs font-medium overflow-hidden whitespace-nowrap text-ellipsis max-w-[200px]">
                  {reel.creator || reel.creatorName} • Original Sound
                </span>
              </div>
              <h3 className="text-white font-bold text-lg mb-1">{reel.title}</h3>
              <p className="text-white/60 text-sm italic">#reels #trending #jaichat</p>
            </div>
          </div>
        ))}
      </div>

      {/* Add Reel Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-sm bg-white rounded-3xl p-8 shadow-2xl"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-gray-900">Share a Reel</h3>
                <button onClick={() => setShowAddModal(false)} className="text-gray-400">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleAddReel} className="space-y-6">
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-2 px-1">YouTube/Shorts URL</label>
                  <div className="relative">
                    <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                    <input 
                      type="url"
                      required
                      value={newReelUrl}
                      onChange={(e) => setNewReelUrl(e.target.value)}
                      placeholder="Paste YouTube Shorts link..."
                      className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 text-sm focus:ring-4 focus:ring-primary/20 transition-all text-gray-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-2 px-1">Title</label>
                  <input 
                    type="text"
                    required
                    value={newReelTitle}
                    onChange={(e) => setNewReelTitle(e.target.value)}
                    placeholder="Witty caption here..."
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 px-4 text-sm focus:ring-4 focus:ring-primary/20 transition-all text-gray-900"
                  />
                </div>

                <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex gap-3">
                  <AlertCircle className="text-blue-500 shrink-0" size={18} />
                  <p className="text-[10px] text-blue-600 font-medium leading-relaxed">
                    Sharing YouTube Shorts allows you to connect your video content directly with the JaiChat community.
                  </p>
                </div>

                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-4 bg-primary text-white rounded-2xl font-bold shadow-xl shadow-primary/30 active:scale-95 transition-all disabled:opacity-50"
                >
                  {isSubmitting ? 'Sharing...' : 'Publish Reel'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <style>{`
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}

