import { useState } from 'react';
import { auth } from '../lib/firebase';
import { useStore } from '../store';
import { useNavigate } from 'react-router-dom';
import { Settings, Wallet, Image, CreditCard, LogOut, ChevronRight, ShieldCheck, SunMoon, QrCode, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Profile() {
  const { profile, setProfile, setUser } = useStore();
  const navigate = useNavigate();
  const [showQR, setShowQR] = useState(false);

  const handleLogout = async () => {
    await auth.signOut();
    setUser(null);
    setProfile(null);
    navigate('/login');
  };

  const sections = [
    { name: 'Wallet', icon: Wallet, color: 'text-orange-500', path: '/wallet', sub: `₹${profile?.walletBalance || 0}` },
    { name: 'Favorites', icon: Image, color: 'text-red-500' },
    { name: 'Moments Post', icon: Image, color: 'text-primary' },
    { name: 'Cards & Offers', icon: CreditCard, color: 'text-blue-500' },
  ];

  return (
    <div className="bg-[#f7f7f7] min-h-full pb-20">
      <div className="bg-white px-6 py-8 flex items-center gap-6 mb-2 border-b border-gray-100">
        <div className="relative" onClick={() => setShowQR(true)}>
          <img 
            src={profile?.photoURL} 
            alt={profile?.displayName} 
            className="w-24 h-24 rounded-3xl object-cover border-4 border-gray-50 shadow-sm cursor-pointer"
          />
          <div className="absolute -bottom-1 -right-1 bg-white p-1.5 rounded-lg shadow-md border border-gray-100">
            <QrCode size={16} className="text-gray-600" />
          </div>
        </div>
        <div className="flex-1">
          <h2 className="text-2xl font-bold text-gray-900 leading-tight">{profile?.displayName}</h2>
          <p className="text-gray-400 text-sm mt-1 mb-3">ID: {profile?.uid?.slice(0, 8)}</p>
          <div className="flex gap-2">
            <span className="px-3 py-1 bg-gray-50 text-[10px] font-bold text-gray-500 rounded-full border border-gray-100 uppercase tracking-tighter">Verified</span>
            <button className="px-3 py-1 bg-gray-50 text-[10px] font-bold text-gray-500 rounded-full border border-gray-100 uppercase tracking-tighter">+ Status</button>
          </div>
        </div>
        <button className="p-3 text-gray-400 bg-gray-50 rounded-2xl border border-gray-100">
          <ChevronRight size={20} />
        </button>
      </div>

      <div className="space-y-2">
        <div className="bg-white border-y border-gray-100 divide-y divide-gray-100">
          {sections.map((item) => {
            const Icon = item.icon;
            return (
              <div 
                key={item.name} 
                onClick={() => item.path && navigate(item.path)}
                className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 cursor-pointer transition-colors"
              >
                <div className={item.color}>
                  <Icon size={24} strokeWidth={2} />
                </div>
                <span className="flex-1 font-bold text-[15px]">{item.name}</span>
                {item.sub && <span className="text-sm text-gray-400 font-bold">{item.sub}</span>}
                <ChevronRight size={18} className="text-gray-300" />
              </div>
            );
          })}
        </div>

        <div className="bg-white border-y border-gray-100 divide-y divide-gray-100">
           <div className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 cursor-pointer">
            <div className="text-purple-500">
              <SunMoon size={24} />
            </div>
            <span className="flex-1 font-bold text-[15px]">Appearance</span>
            <ChevronRight size={18} className="text-gray-300" />
          </div>
          <div className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 cursor-pointer">
            <div className="text-blue-600">
              <ShieldCheck size={24} />
            </div>
            <span className="flex-1 font-bold text-[15px]">Security & Privacy</span>
            <ChevronRight size={18} className="text-gray-300" />
          </div>
           <div className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 cursor-pointer">
            <div className="text-gray-400">
              <Settings size={24} />
            </div>
            <span className="flex-1 font-bold text-[15px]">Settings</span>
            <ChevronRight size={18} className="text-gray-300" />
          </div>
        </div>

        <div className="p-6">
          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-4 bg-white border border-gray-200 text-red-500 font-bold rounded-2xl shadow-sm hover:bg-red-50 hover:border-red-100 transition-all active:scale-[0.98]"
          >
            <LogOut size={20} />
            Log Out
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showQR && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
              onClick={() => setShowQR(false)} 
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-sm bg-white rounded-[2rem] overflow-hidden shadow-2xl"
            >
              <div className="bg-primary p-8 text-center text-white">
                <div className="flex justify-between items-start mb-6">
                   <div className="text-left">
                      <h3 className="text-xl font-bold">{profile?.displayName}</h3>
                      <p className="text-sm opacity-80">Scan to add me on JaiChat</p>
                   </div>
                   <button onClick={() => setShowQR(false)} className="p-2 hover:bg-white/20 rounded-full">
                      <X size={24} />
                   </button>
                </div>
                <div className="bg-white p-6 rounded-3xl inline-block shadow-inner">
                  <QRCodeSVG value={profile?.uid || ''} size={200} />
                </div>
              </div>
              <div className="p-6 flex items-center gap-4 bg-gray-50">
                 <img src={profile?.photoURL} alt="" className="w-12 h-12 rounded-xl" />
                 <div className="text-left">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">JaiChat Profile</p>
                    <p className="text-sm font-medium text-gray-400 truncate w-40">{profile?.uid}</p>
                 </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
