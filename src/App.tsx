/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { useStore } from './store';
import { getSocket } from './lib/socket';

// Pages
import ChatList from './pages/ChatList';
import ChatRoom from './pages/ChatRoom';
import Moments from './pages/Moments';
import Contacts from './pages/Contacts';
import Profile from './pages/Profile';
import Wallet from './pages/Wallet';
import Shop from './pages/Shop';
import VisualShop from './pages/VisualShop';
import JaiStore from './pages/JaiStore';
import NovaMap from './pages/NovaMap';
import Reels from './pages/Reels';
import Scanner from './pages/Scanner';
import AutoTrendSound from './pages/AutoTrendSound';
import JaiGPT from './pages/JaiGPT';
import Login from './pages/Login';

// Components
import Navigation from './components/Navigation';
import Header from './components/Header';
import { AnimatePresence, motion } from 'framer-motion';

function AppContent() {
  const { user, setUser, setProfile, profile } = useStore();
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        // Fetch or create profile
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        
        if (!userSnap.exists()) {
          const newProfile = {
            uid: user.uid,
            displayName: user.displayName || 'User',
            email: user.email || '',
            photoURL: user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`,
            status: 'Hey there! I am using JaiChat.',
            walletBalance: 0,
            createdAt: new Date().toISOString(),
          };
          await setDoc(userRef, newProfile);
          setProfile(newProfile);
        } else {
          setProfile(userSnap.data() as any);
        }

        // Setup real-time listener for profile (wallet updates, etc.)
        onSnapshot(userRef, (doc) => {
          if (doc.exists()) {
            setProfile(doc.data() as any);
          }
        }, (error) => {
          handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        });

        // Connect socket
        getSocket(user.uid);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [setUser, setProfile]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-white">
        <motion.div
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ repeat: Infinity, duration: 1.5 }}
          className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center text-white font-bold text-2xl"
        >
          J
        </motion.div>
      </div>
    );
  }

  const hideNav = ['/login', '/chat/'].some(path => location.pathname.startsWith(path));

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto bg-white shadow-xl overflow-hidden relative border-x border-gray-100">
      {!user ? (
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      ) : (
        <>
          {!location.pathname.includes('/chat/') && <Header title={getPageTitle(location.pathname)} />}
          <main className="flex-1 overflow-y-auto pb-16">
            <AnimatePresence mode="wait">
              <Routes location={location}>
                <Route path="/" element={<Navigate to="/chats" />} />
                <Route path="/chats" element={<ChatList />} />
                <Route path="/chat/:chatId" element={<ChatRoom />} />
                <Route path="/moments" element={<Moments />} />
                <Route path="/contacts" element={<Contacts />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/wallet" element={<Wallet />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/jaistore" element={<JaiStore />} />
                <Route path="/visual-shop" element={<VisualShop />} />
                <Route path="/map" element={<NovaMap />} />
                <Route path="/reels" element={<Reels />} />
                <Route path="/auto-trend-sound" element={<AutoTrendSound />} />
                <Route path="/scan" element={<Scanner />} />
                <Route path="/gpt" element={<JaiGPT />} />
                <Route path="*" element={<Navigate to="/chats" />} />
              </Routes>
            </AnimatePresence>
          </main>
          {!hideNav && <Navigation />}
        </>
      )}
    </div>
  );
}

function getPageTitle(pathname: string) {
  if (pathname.includes('/chats')) return 'Chats';
  if (pathname.includes('/moments')) return 'Moments';
  if (pathname.includes('/contacts')) return 'Contacts';
  if (pathname.includes('/profile')) return 'Me';
  if (pathname.includes('/wallet')) return 'Wallet';
  if (pathname.includes('/shop')) return 'Shop';
  if (pathname.includes('/jaistore')) return 'JaiStore';
  if (pathname.includes('/visual-shop')) return 'Visual Search';
  if (pathname.includes('/map')) return 'Nova Map';
  if (pathname.includes('/reels')) return 'Reels';
  if (pathname.includes('/auto-trend-sound')) return 'AI Trend Sound';
  if (pathname.includes('/scan')) return 'Scan & Pay';
  if (pathname.includes('/gpt')) return 'JaiGPT';
  return 'JaiChat';
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}
