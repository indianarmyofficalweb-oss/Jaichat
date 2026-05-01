import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ArrowLeft, Music, Image as ImageIcon, Video, Type, 
  Globe, Sparkles, Check, ChevronRight, Play, Loader2, Upload, X, ExternalLink
} from 'lucide-react';
import { suggestTrendingSongs, SongSuggestion } from '../services/trendSoundService';
import { useStore } from '../store';
import { db } from '../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

const LANGUAGES = [
  { code: 'Assamese', name: 'Assamese 🇮🇳', flag: '🇮🇳' },
  { code: 'Hindi', name: 'Hindi 🇮🇳', flag: '🇮🇳' },
  { code: 'English', name: 'English 🌍', flag: '🌍' },
  { code: 'Bengali', name: 'Bengali 🇮🇳', flag: '🇮🇳' },
  { code: 'Tamil', name: 'Tamil 🇮🇳', flag: '🇮🇳' },
  { code: 'Malayalam', name: 'Malayalam 🇮🇳', flag: '🇮🇳' },
];

export default function AutoTrendSound() {
  const navigate = useNavigate();
  const { user, profile } = useStore();
  const [step, setStep] = useState<'content' | 'language' | 'analyzing' | 'suggestions'>('content');
  const [contentType, setContentType] = useState<'text' | 'image' | 'video'>('text');
  const [contentData, setContentData] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState(LANGUAGES[0]);
  const [suggestions, setSuggestions] = useState<SongSuggestion[]>([]);
  const [selectedSong, setSelectedSong] = useState<SongSuggestion | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('image/')) {
      setContentType('image');
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setContentData(result);
        setPreviewUrl(result);
      };
      reader.readAsDataURL(file);
    } else if (file.type.startsWith('video/')) {
      setContentType('video');
      // For simplicity, we store the name/type and a placeholder preview
      setContentData(`Video: ${file.name}, ${Math.round(file.size / 1024 / 1024)}MB`);
      setPreviewUrl('https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=800&auto=format&fit=crop&q=60');
    }
  };

  const startAnalysis = async () => {
    setStep('analyzing');
    try {
      const results = await suggestTrendingSongs(
        { type: contentType, data: contentData },
        selectedLanguage.code
      );
      setSuggestions(results);
      setStep('suggestions');
    } catch (error) {
      console.error(error);
      setStep('content');
      alert("Failed to analyze content. Please try again.");
    }
  };

  const handlePublish = async () => {
    if (!user || !selectedSong) return;
    setIsPublishing(true);
    try {
      await addDoc(collection(db, 'moments'), {
        authorId: user.uid,
        content: `Uploaded via AutoTrendSound: ${contentType === 'text' ? contentData : 'Check out my new post!'}`,
        media: previewUrl ? [previewUrl] : [],
        song: selectedSong,
        likes: [],
        comments: 0,
        createdAt: serverTimestamp(),
        type: 'musical_post'
      });
      navigate('/moments');
    } catch (error) {
      console.error(error);
      setIsPublishing(false);
    }
  };

  return (
    <div className="min-h-full bg-gray-50 flex flex-col text-gray-900">
      {/* Header */}
      <div className="px-4 py-6 flex items-center justify-between border-b border-gray-100 bg-white">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <ArrowLeft size={24} />
          </button>
          <div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-blue-600">Auto Trend Sound</h1>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">AI-Powered Music Matching</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-8">
        <AnimatePresence mode="wait">
          {step === 'content' && (
            <motion.div 
              key="step-content"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="space-y-8"
            >
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-extrabold text-gray-900 leading-tight">What are you sharing?</h2>
                <p className="text-gray-500 text-sm">Upload content and let AI find the perfect trend for you.</p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {/* Image/Video Upload Card */}
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className={`relative h-64 rounded-[2.5rem] border-4 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center p-6 ${
                    previewUrl ? 'border-primary bg-primary/5' : 'border-gray-200 bg-gray-50 hover:border-primary/50'
                  }`}
                >
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    accept="image/*,video/*"
                    onChange={handleFileChange}
                  />
                  {previewUrl ? (
                    <div className="relative w-full h-full">
                      <img src={previewUrl} alt="Preview" className="w-full h-full object-cover rounded-3xl" />
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewUrl(null);
                          setContentData('');
                        }}
                        className="absolute top-2 right-2 p-1.5 bg-black/50 text-white rounded-full backdrop-blur-sm"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="w-16 h-16 bg-white rounded-2xl shadow-xl shadow-gray-200 flex items-center justify-center text-primary mb-4">
                        <Upload size={32} />
                      </div>
                      <p className="font-bold text-gray-900">Upload Photo/Video</p>
                      <p className="text-xs text-gray-400 mt-1">Tap to select from gallery</p>
                    </>
                  )}
                </div>

                {/* Text Input Card */}
                {!previewUrl && (
                  <div className="bg-white rounded-[2.5rem] p-6 shadow-sm border border-gray-100">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-2 bg-blue-50 text-blue-500 rounded-xl">
                        <Type size={20} />
                      </div>
                      <h3 className="font-bold text-gray-900">Write something</h3>
                    </div>
                    <textarea 
                      value={contentType === 'text' ? contentData : ''}
                      onChange={(e) => {
                        setContentType('text');
                        setContentData(e.target.value);
                      }}
                      placeholder="Share your thoughts, feelings or a scene description..."
                      className="w-full h-32 bg-gray-50 rounded-2xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none text-gray-900"
                    />
                  </div>
                )}
              </div>

              <div className="pt-4">
                <button 
                  onClick={() => setStep('language')}
                  disabled={!contentData}
                  className="w-full py-5 bg-gray-900 text-white rounded-3xl font-bold flex items-center justify-center gap-3 shadow-2xl active:scale-95 transition-all disabled:opacity-50 disabled:grayscale"
                >
                  Continue to Language <ChevronRight size={20} />
                </button>
              </div>
            </motion.div>
          )}

          {step === 'language' && (
            <motion.div 
              key="step-language"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-8"
            >
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-extrabold text-gray-900">Pick your style</h2>
                <p className="text-gray-500 text-sm">Select a language to get language-specific trending music.</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {LANGUAGES.map((lang) => (
                  <button 
                    key={lang.code}
                    onClick={() => setSelectedLanguage(lang)}
                    className={`p-6 rounded-[2rem] border-2 transition-all flex flex-col items-center gap-3 ${
                      selectedLanguage.code === lang.code 
                        ? 'border-primary bg-primary/5 text-primary' 
                        : 'border-gray-100 bg-white text-gray-500 grayscale'
                    }`}
                  >
                    <span className="text-3xl">{lang.flag}</span>
                    <span className="font-bold text-sm tracking-tight">{lang.name}</span>
                    {selectedLanguage.code === lang.code && <div className="p-1 bg-primary text-white rounded-full"><Check size={10} /></div>}
                  </button>
                ))}
              </div>

              <div className="flex gap-4 pt-4">
                <button 
                  onClick={() => setStep('content')}
                  className="flex-1 py-5 bg-gray-100 text-gray-900 rounded-3xl font-bold active:scale-95 transition-all"
                >
                  Back
                </button>
                <button 
                  onClick={startAnalysis}
                  className="flex-[2] py-5 bg-primary text-white rounded-3xl font-bold flex items-center justify-center gap-3 shadow-xl shadow-primary/30 active:scale-95 transition-all"
                >
                  Find Trends <Sparkles size={20} />
                </button>
              </div>
            </motion.div>
          )}

          {step === 'analyzing' && (
            <motion.div 
              key="step-analyzing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center h-full space-y-8 pt-20"
            >
              <div className="relative">
                <div className="w-32 h-32 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center text-primary">
                  <Sparkles size={40} />
                </div>
              </div>
              <div className="text-center space-y-3">
                <h3 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-blue-600">AI Analysis in Progress</h3>
                <p className="text-gray-500 max-w-xs leading-relaxed">
                  Our neural networks are analyzing the mood, vibe, and scene to find the perfect musical match...
                </p>
              </div>
            </motion.div>
          )}

          {step === 'suggestions' && (
            <motion.div 
              key="step-suggestions"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-extrabold text-gray-900">Top Matches</h2>
                  <p className="text-gray-500 text-sm">Picked by AI based on your {contentType}.</p>
                </div>
                <div className="p-3 bg-primary/10 text-primary rounded-2xl flex items-center gap-2 font-bold text-xs">
                  {selectedLanguage.flag} {selectedLanguage.code}
                </div>
              </div>

              <div className="space-y-4">
                {suggestions.map((song, idx) => (
                  <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0, transition: { delay: idx * 0.1 } }}
                    key={idx}
                    onClick={() => setSelectedSong(song)}
                    className={`p-5 rounded-[2rem] border-2 transition-all cursor-pointer flex items-center gap-5 ${
                      selectedSong?.title === song.title 
                        ? 'border-primary bg-primary text-white shadow-xl shadow-primary/30' 
                        : 'border-white bg-white hover:border-primary/30'
                    }`}
                  >
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                      selectedSong?.title === song.title ? 'bg-white/20' : 'bg-primary/10 text-primary'
                    }`}>
                      <Play size={24} fill={selectedSong?.title === song.title ? 'white' : 'currentColor'} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className={`font-bold truncate ${selectedSong?.title === song.title ? 'text-white' : 'text-gray-900'}`}>{song.title}</h4>
                        <a 
                          href={song.youtubeUrl} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className={`p-1.5 rounded-lg transition-colors ${
                            selectedSong?.title === song.title ? 'hover:bg-white/20 text-white' : 'hover:bg-gray-100 text-red-500'
                          }`}
                          title="Preview on YouTube"
                        >
                          <ExternalLink size={14} />
                        </a>
                      </div>
                      <p className={`text-[11px] font-medium truncate opacity-70 ${selectedSong?.title === song.title ? 'text-white' : 'text-gray-400'}`}>{song.artist}</p>
                      <p className={`mt-2 text-[10px] leading-relaxed line-clamp-1 italic ${selectedSong?.title === song.title ? 'text-white/80' : 'text-primary'}`}>
                        "{song.reason}"
                      </p>
                    </div>
                    <div className={`px-3 py-1.5 rounded-full text-[9px] font-bold uppercase tracking-widest shrink-0 ${
                      selectedSong?.title === song.title ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
                    }`}>
                      {song.mood}
                    </div>
                  </motion.div>
                ))}
              </div>

              <div className="flex gap-4 pt-4">
                <button 
                  onClick={() => setStep('language')}
                  className="flex-1 py-5 bg-gray-100 text-gray-900 rounded-3xl font-bold active:scale-95 transition-all"
                >
                  Rescan
                </button>
                <button 
                  onClick={handlePublish}
                  disabled={!selectedSong || isPublishing}
                  className="flex-[2] py-5 bg-primary text-white rounded-3xl font-bold flex items-center justify-center gap-3 shadow-xl shadow-primary/30 active:scale-95 transition-all disabled:opacity-50"
                >
                  {isPublishing ? <Loader2 className="animate-spin" /> : <Music size={20} />}
                  Publish with Music
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {step !== 'analyzing' && (
        <div className="p-8 text-center bg-white/50 border-t border-gray-100">
          <p className="text-gray-400 text-[10px] font-bold uppercase tracking-[0.2em]">Powered by Gemini AI Engine</p>
        </div>
      )}
    </div>
  );
}
