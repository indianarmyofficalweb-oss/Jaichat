import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, X, CheckCircle2, AlertCircle, Loader2, Wallet, IndianRupee } from 'lucide-react';
import { useStore } from '../store';
import { doc, getDoc, updateDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

export default function Scanner() {
  const navigate = useNavigate();
  const { user, profile } = useStore();
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'confirming' | 'processing' | 'success' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState('0');
  const [targetUser, setTargetUser] = useState<{ uid: string, displayName: string } | null>(null);

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "reader",
      { fps: 10, qrbox: { width: 250, height: 250 } },
      /* verbose= */ false
    );

    scanner.render(onScanSuccess, onScanFailure);

    function onScanSuccess(decodedText: string) {
      scanner.clear();
      handleScan(decodedText);
    }

    function onScanFailure(error: any) {
      // console.warn(`Code scan error: ${error}`);
    }

    return () => {
      scanner.clear().catch(e => console.error("Failed to clear scanner", e));
    };
  }, []);

  const handleScan = async (text: string) => {
    setScanResult(text);
    setLoading(true);
    setPaymentStatus('confirming');
    setError(null);
    
    try {
      // 1. Check if it's a registered JaiChat user ID (Internal)
      const userDoc = await getDoc(doc(db, 'users', text));
      if (userDoc.exists()) {
        setTargetUser({ uid: text, displayName: userDoc.data().displayName });
      } else if (text.startsWith('upi://pay')) {
        // 2. Handle External UPI QR (GPay, PhonePe, etc.)
        const url = new URL(text);
        const pa = url.searchParams.get('pa'); // VPA
        const pn = url.searchParams.get('pn'); // Name
        const am = url.searchParams.get('am'); // Amount
        
        if (pa) {
          setTargetUser({ uid: pa, displayName: pn || pa });
          if (am) setAmount(am);
        } else {
          throw new Error("Invalid UPI QR Content");
        }
      } else {
        throw new Error("Unknown QR code. Please scan a JaiChat QR or UPI code.");
      }
    } catch (err: any) {
      setError(err.message);
      setPaymentStatus('error');
    } finally {
      setLoading(false);
    }
  };

  const handleExternalPay = () => {
    if (!scanResult || !scanResult.startsWith('upi://')) return;
    // This triggers the device's native app selector for UPI links
    window.location.href = scanResult;
  };

  const handlePay = async () => {
    if (!user || !targetUser || parseFloat(amount) <= 0) return;
    
    setPaymentStatus('processing');
    try {
      // 1. Check sender balance
      const senderDoc = await getDoc(doc(db, 'users', user.uid));
      const senderBalance = senderDoc.data()?.walletBalance || 0;
      const payAmount = parseFloat(amount);

      if (senderBalance < payAmount) {
        throw new Error("Insufficient balance in JaiWallet");
      }

      // 2. Perform transaction (Social mock for now, but following DB logic)
      // Update sender
      await updateDoc(doc(db, 'users', user.uid), {
        walletBalance: senderBalance - payAmount,
        updatedAt: serverTimestamp()
      });

      // Update recipient if internal
      const recipientDoc = await getDoc(doc(db, 'users', targetUser.uid));
      if (recipientDoc.exists()) {
        await updateDoc(doc(db, 'users', targetUser.uid), {
          walletBalance: (recipientDoc.data().walletBalance || 0) + payAmount,
          updatedAt: serverTimestamp()
        });
      }

      // 3. Record transaction
      await addDoc(collection(db, 'transactions'), {
        userId: user.uid,
        type: 'send',
        amount: payAmount,
        otherPartyId: targetUser.uid,
        status: 'success',
        createdAt: serverTimestamp()
      });

      setPaymentStatus('success');
      setTimeout(() => navigate('/wallet'), 2000);
    } catch (err: any) {
      setError(err.message);
      setPaymentStatus('error');
    }
  };

  return (
    <div className="min-h-full bg-gray-900 flex flex-col text-white">
      {/* Header */}
      <div className="p-4 flex items-center gap-4 bg-black/50 backdrop-blur-md">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-white/10 rounded-full">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-xl font-bold">Scan to Pay</h1>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-6">
        <AnimatePresence mode="wait">
          {paymentStatus === 'idle' && (
            <motion.div 
              key="scanner"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full max-w-sm aspect-square bg-gray-800 rounded-3xl overflow-hidden shadow-2xl relative border-2 border-white/10"
            >
              <div id="reader" className="w-full"></div>
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-64 h-64 border-2 border-primary/50 rounded-2xl relative">
                  <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-primary rounded-tl-xl animate-pulse" />
                  <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-primary rounded-tr-xl animate-pulse" />
                  <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-primary rounded-bl-xl animate-pulse" />
                  <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-primary rounded-br-xl animate-pulse" />
                </div>
              </div>
            </motion.div>
          )}

          {paymentStatus === 'confirming' && targetUser && (
            <motion.div 
              key="confirm"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full max-w-sm bg-white rounded-[2.5rem] p-8 text-gray-900 shadow-2xl"
            >
              <div className="flex flex-col items-center text-center space-y-6">
                <div className="w-20 h-20 bg-primary/10 rounded-3xl flex items-center justify-center text-primary">
                  <Wallet size={40} />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">Paying to</h2>
                  <p className="text-primary font-bold text-lg mt-1">{targetUser.displayName}</p>
                </div>

                <div className="w-full space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest block pl-2">Enter Amount</label>
                  <div className="relative">
                    <span className="absolute left-6 top-1/2 -translate-y-1/2 text-2xl font-bold text-gray-400">₹</span>
                    <input 
                      type="number" 
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full bg-gray-100 border-none rounded-2xl py-6 pl-12 pr-6 text-3xl font-extrabold focus:ring-4 focus:ring-primary/20 transition-all"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="w-full flex flex-col gap-3 pt-4">
                  {scanResult?.startsWith('upi://') ? (
                    <button 
                      onClick={handleExternalPay}
                      className="w-full py-4 bg-gray-900 text-white rounded-2xl font-bold shadow-xl flex items-center justify-center gap-2 active:scale-95 transition-all"
                    >
                      <img src="https://www.gstatic.com/images/branding/product/2x/gpay_512dp.png" className="w-5 h-5" alt="" />
                      Pay with GPay / UPI App
                    </button>
                  ) : (
                    <button 
                      onClick={handlePay}
                      disabled={parseFloat(amount) <= 0}
                      className="w-full py-4 bg-primary text-white rounded-2xl font-bold shadow-xl shadow-primary/30 active:scale-95 transition-transform disabled:opacity-50"
                    >
                      Pay with JaiWallet
                    </button>
                  )}
                  
                  <button 
                    onClick={() => setPaymentStatus('idle')}
                    className="w-full py-3 text-gray-400 text-sm font-bold hover:text-gray-600 transition-colors"
                  >
                    Cancel Scan
                  </button>
                </div>
                
                <div className="flex items-center gap-2 text-[10px] text-gray-400 font-bold uppercase">
                  <CheckCircle2 size={12} className="text-green-500" /> Secure Payment via JaiWallet
                </div>
              </div>
            </motion.div>
          )}

          {paymentStatus === 'processing' && (
            <motion.div 
              key="processing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center"
            >
              <Loader2 size={64} className="text-primary animate-spin" />
              <p className="mt-6 text-xl font-bold animate-pulse">Processing Payment...</p>
            </motion.div>
          )}

          {paymentStatus === 'success' && (
            <motion.div 
              key="success"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              className="flex flex-col items-center text-center"
            >
              <div className="w-24 h-24 bg-green-500 rounded-full flex items-center justify-center text-white mb-6">
                <CheckCircle2 size={64} />
              </div>
              <h2 className="text-3xl font-extrabold">Payment Sent!</h2>
              <p className="text-gray-400 mt-2">Successfully paid ₹{amount} to {targetUser?.displayName}</p>
            </motion.div>
          )}

          {paymentStatus === 'error' && (
            <motion.div 
              key="error"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              className="flex flex-col items-center text-center p-8 bg-white rounded-3xl text-gray-900"
            >
              <AlertCircle size={64} className="text-red-500 mb-4" />
              <h2 className="text-xl font-bold text-red-500">Payment Failed</h2>
              <p className="text-gray-500 mt-2">{error}</p>
              <button 
                onClick={() => setPaymentStatus('idle')}
                className="mt-6 px-12 py-3 bg-gray-100 rounded-xl font-bold"
              >
                Try Again
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {paymentStatus === 'idle' && (
        <div className="p-8 text-center bg-black/40">
          <p className="text-gray-400 text-sm font-medium">Scan any JaiChat QR or UPI code to pay instantly.</p>
        </div>
      )}
    </div>
  );
}
