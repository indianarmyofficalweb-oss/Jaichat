import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleGenAI } from "@google/genai";
import { motion, AnimatePresence } from 'framer-motion';
import { Search, ArrowLeft, Download, Star, Info, Gamepad2, Sparkles, ExternalLink, Loader2, Play } from 'lucide-react';

interface AppResult {
  title: string;
  developer: string;
  rating: string;
  description: string;
  category: string;
  playStoreUrl: string;
  iconHint: string;
}

export default function JaiStore() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AppResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setHasSearched(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const prompt = `You are the JaiStore AI Assistant. A user is looking for apps/games based on this query: "${query}".
      Provide a list of 4-5 real, popular apps or games that matching this category.
      Respond ONLY with a JSON array of objects with these fields:
      - title: name of the app
      - developer: developer name
      - rating: average rating (e.g., "4.5")
      - description: a catchy 1-sentence description
      - category: type (e.g., "Action", "Social", "Utility")
      - playStoreUrl: the actual Google Play Store link
      - iconHint: a single keyword representing the icon (e.g., "gun", "car", "chat")`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: { responseMimeType: "application/json" }
      });

      const data = JSON.parse(response.text || '[]');
      setResults(data);
    } catch (error) {
      console.error("JaiStore Error:", error);
      alert("Failed to fetch app data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#F8F9FF]">
      {/* Header */}
      <div className="bg-white px-6 py-8 rounded-b-[2.5rem] shadow-sm border-b border-gray-100">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate(-1)} className="p-2 bg-gray-50 rounded-full text-gray-400">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              JaiStore <Sparkles size={20} className="text-primary" />
            </h1>
            <p className="text-xs font-medium text-gray-400 uppercase tracking-widest">AI Digital Marketplace</p>
          </div>
        </div>

        <form onSubmit={handleSearch} className="relative group">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <Search size={20} className="text-gray-300 group-focus-within:text-primary transition-colors" />
          </div>
          <input 
            type="text" 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for 'Battle Royale', 'Fitness', etc."
            className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-4 text-sm font-medium focus:outline-none focus:ring-4 focus:ring-primary/5 focus:bg-white focus:border-primary/20 transition-all"
          />
          <button 
            type="submit"
            className="absolute right-2 top-2 bottom-2 px-6 bg-primary text-white rounded-xl text-xs font-bold shadow-lg shadow-primary/20 active:scale-95 transition-transform"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : 'Find'}
          </button>
        </form>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {!hasSearched ? (
          <div className="h-full flex flex-col items-center justify-center text-center opacity-40">
            <Gamepad2 size={64} className="mb-4 text-gray-300" />
            <h2 className="text-lg font-bold text-gray-900">What are you looking for?</h2>
            <p className="text-sm max-w-[200px] mt-1">Search for any category of apps or games.</p>
          </div>
        ) : loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-white rounded-3xl p-5 border border-gray-100 animate-pulse">
                <div className="flex gap-4">
                  <div className="w-16 h-16 bg-gray-100 rounded-2xl" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-100 rounded w-1/3" />
                    <div className="h-3 bg-gray-100 rounded w-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-4 pb-12">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-2 mb-2 flex items-center gap-2">
              <Play size={10} className="fill-current" /> Top Recommendations
            </h3>
            <AnimatePresence mode="popLayout">
              {results.map((app, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm hover:shadow-xl hover:border-primary/20 transition-all group"
                >
                  <div className="flex gap-4 items-start">
                    <div className="w-16 h-16 bg-gradient-to-br from-primary/10 to-blue-500/10 rounded-2xl flex items-center justify-center text-primary relative overflow-hidden">
                      <div className="absolute inset-0 opacity-10 group-hover:scale-110 transition-transform">
                        <img 
                          src={`https://source.unsplash.com/100x100/?${app.iconHint},app`} 
                          alt="" 
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <Gamepad2 size={32} className="relative z-10" />
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-bold text-gray-900">{app.title}</h4>
                          <p className="text-[10px] font-medium text-gray-400">{app.developer} • {app.category}</p>
                        </div>
                        <div className="flex items-center gap-1 bg-yellow-400/10 text-yellow-600 px-2 py-0.5 rounded-lg">
                          <Star size={10} className="fill-current" />
                          <span className="text-[10px] font-bold">{app.rating}</span>
                        </div>
                      </div>
                      
                      <p className="text-xs text-gray-500 mt-2 leading-relaxed line-clamp-2">
                        {app.description}
                      </p>

                      <div className="flex gap-2 mt-4">
                        <a 
                          href={app.playStoreUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 bg-gray-900 text-white py-2.5 rounded-xl text-[10px] font-bold flex items-center justify-center gap-2 hover:bg-black transition-colors"
                        >
                          <Download size={14} /> Play Store
                        </a>
                        <button className="p-2.5 bg-gray-50 text-gray-400 rounded-xl hover:bg-gray-100 transition-colors">
                          <Info size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            
            {results.length === 0 && (
              <div className="p-8 text-center text-gray-400 italic text-sm">
                No apps found for this search. Try something else.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
