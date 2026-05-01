import React from 'react';
import { ExternalLink } from 'lucide-react';

interface AdBannerProps {
  slot?: string;
  format?: 'banner' | 'rectangle';
}

export default function AdBanner({ format = 'banner' }: AdBannerProps) {
  return (
    <div className={`relative bg-gray-50 border border-gray-100 rounded-2xl overflow-hidden mb-4 group cursor-pointer ${
      format === 'banner' ? 'h-24' : 'h-64'
    }`}>
      {/* Ad Label */}
      <div className="absolute top-2 left-2 z-10 flex items-center gap-1 bg-white/80 backdrop-blur-sm px-1.5 py-0.5 rounded text-[8px] font-bold text-gray-400 uppercase tracking-tighter">
        Ads by Google
      </div>

      <div className="flex h-full items-center px-4 gap-4">
        <div className={`bg-gradient-to-br from-primary/10 to-blue-500/10 rounded-xl flex items-center justify-center shrink-0 ${
          format === 'banner' ? 'w-16 h-16' : 'w-full h-32'
        }`}>
          <img 
            src="https://www.gstatic.com/images/branding/googlelogo/2x/googlelogo_color_92x30dp.png" 
            alt="Google" 
            className="w-12 opacity-30 grayscale group-hover:grayscale-0 transition-all"
          />
        </div>
        
        <div className="flex-1 min-w-0">
          <h4 className="text-xs font-bold text-gray-900 truncate uppercase tracking-wide">Premium Workspace AI</h4>
          <p className="text-[10px] text-gray-500 line-clamp-2 mt-0.5 leading-tight">
            Boost your productivity with the next generation of AI tools. Sign up for free today.
          </p>
          <div className="flex items-center gap-1 mt-2 text-primary text-[10px] font-bold">
            Learn More <ExternalLink size={10} />
          </div>
        </div>
      </div>
      
      {/* Real AdSense script placeholder */}
      {/* 
        <ins className="adsbygoogle"
             style={{ display: 'block' }}
             data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
             data-ad-slot={slot}
             data-ad-format="auto"
             data-full-width-responsive="true"></ins>
      */}
    </div>
  );
}
