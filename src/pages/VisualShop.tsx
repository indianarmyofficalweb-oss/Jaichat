import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleGenAI } from "@google/genai";
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Upload, ArrowLeft, Loader2, ShoppingCart, ExternalLink, Sparkles, X } from 'lucide-react';

interface SearchResult {
  productName: string;
  description: string;
  estimatedPrice: string;
  category: string;
  shoppingLinks: {
    platform: string;
    url: string;
  }[];
}

export default function VisualShop() {
  const navigate = useNavigate();
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
        analyzeImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const analyzeImage = async (base64Image: string) => {
    setLoading(true);
    setResult(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const base64Data = base64Image.split(',')[1];

      const prompt = `Analyze this image of a clothing item (specifically a dress or similar). 
      Identify its style, material, color, and pattern. 
      Provide a concise JSON response with the following fields:
      - productName: a descriptive name for the item
      - description: a short summary of the item's features
      - estimatedPrice: a rough price range in INR (e.g., "₹1,500 - ₹3,000")
      - category: the type of clothing
      - shoppingLinks: an array of objects with 'platform' (like Amazon, Flipkart, Myntra) and a search 'url' for that platform based on the item description.
      Example URL format: "https://www.amazon.in/s?k=floral+maxi+dress+blue"`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            parts: [
              { text: prompt },
              { inlineData: { mimeType: "image/jpeg", data: base64Data } }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json"
        }
      });

      const data = JSON.parse(response.text || '{}');
      setResult(data as SearchResult);
    } catch (error) {
      console.error("Analysis failed:", error);
      alert("Failed to analyze image. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white min-h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-4 p-4 border-b border-gray-100">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-xl font-bold text-gray-900">Visual Shopping</h1>
      </div>

      <div className="flex-1 p-6 overflow-y-auto">
        {!image ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-8 mt-12">
            <div className="w-24 h-24 bg-primary/10 rounded-3xl flex items-center justify-center text-primary">
              <Camera size={48} />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Find Your Style</h2>
              <p className="text-gray-500 mt-2 max-w-xs">Upload a photo of any outfit to find matches on Flipkart, Amazon and more.</p>
            </div>
            
            <div className="w-full space-y-3">
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-4 bg-primary text-white rounded-2xl font-bold flex items-center justify-center gap-3 shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all"
              >
                <Upload size={20} />
                Upload Photo
              </button>
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={handleImageUpload} 
              />
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Image Preview */}
            <div className="relative aspect-[4/5] rounded-3xl overflow-hidden shadow-2xl bg-gray-100 group">
              <img src={image} alt="Target clothing" className="w-full h-full object-cover" />
              <button 
                onClick={() => { setImage(null); setResult(null); }}
                className="absolute top-4 right-4 p-2 bg-black/40 backdrop-blur-md rounded-full text-white hover:bg-black/60 transition-colors"
              >
                <X size={20} />
              </button>
              {loading && (
                <div className="absolute inset-0 bg-black/20 backdrop-blur-sm flex flex-col items-center justify-center text-white">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  >
                    <Loader2 size={48} />
                  </motion.div>
                  <p className="mt-4 font-bold text-lg tracking-wide uppercase">Analyzing with AI...</p>
                </div>
              )}
            </div>

            {/* AI Results */}
            <AnimatePresence>
              {result && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6 pb-12"
                >
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-primary/10 text-primary rounded-2xl">
                      <Sparkles size={24} />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-gray-900">{result.productName}</h3>
                      <p className="text-primary font-bold mt-1 text-lg">{result.estimatedPrice}</p>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-3xl p-6 border border-gray-100">
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">AI Comparison</h4>
                    <p className="text-gray-600 leading-relaxed text-sm">{result.description}</p>
                  </div>

                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-2">Buy on Marketplace</h4>
                    {result.shoppingLinks.map((link, idx) => (
                      <motion.a
                        key={idx}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        whileHover={{ x: 4 }}
                        className="flex items-center justify-between p-5 bg-white border border-gray-100 rounded-3xl shadow-sm hover:border-primary/30 transition-all"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-gray-900 font-bold">
                            {link.platform.charAt(0)}
                          </div>
                          <span className="font-bold text-gray-900">{link.platform}</span>
                        </div>
                        <ExternalLink size={20} className="text-primary" />
                      </motion.a>
                    ))}
                  </div>

                  <button 
                    onClick={() => { setImage(null); setResult(null); }}
                    className="w-full py-4 bg-gray-100 text-gray-900 rounded-2xl font-bold hover:bg-gray-200 transition-colors"
                  >
                    Search Another Item
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
