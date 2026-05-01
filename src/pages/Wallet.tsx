import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, orderBy, onSnapshot, doc, updateDoc, increment, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useStore } from '../store';
import { motion } from 'framer-motion';
import { Wallet as WalletIcon, ArrowUpRight, ArrowDownLeft, Plus, History, QrCode } from 'lucide-react';
import { cn } from '../components/utils';

interface Transaction {
  id: string;
  type: 'send' | 'receive' | 'deposit';
  amount: number;
  status: string;
  createdAt: any;
}

export default function Wallet() {
  const navigate = useNavigate();
  const { user, profile } = useStore();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [showAddMoney, setShowAddMoney] = useState(false);
  const [amount, setAmount] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    // Load Razorpay Script
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setTransactions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'transactions');
    });
    return () => unsubscribe();
  }, [user]);

  const handleDeposit = async () => {
    if (!amount || isNaN(Number(amount)) || !user || isProcessing) return;
    const numAmount = Number(amount);
    setIsProcessing(true);

    try {
      // 1. Create order on the server
      const orderResponse = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: numAmount })
      });

      const order = await orderResponse.json();
      if (!orderResponse.ok) throw new Error(order.error || "Order creation failed");

      // Handle Simulated Payment (No keys setup)
      if (order.simulated) {
        console.log("Running in simulated payment mode");
        // Simulate a delay
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        // Directly update balance for simulation
        await updateDoc(doc(db, 'users', user.uid), {
          walletBalance: increment(numAmount)
        });

        await addDoc(collection(db, 'transactions'), {
          userId: user.uid,
          type: 'deposit',
          amount: numAmount,
          status: 'completed',
          isSimulated: true,
          createdAt: serverTimestamp()
        });

        setAmount('');
        setShowAddMoney(false);
        setIsProcessing(false);
        return;
      }

      // 2. Open Razorpay Checkout for Real Payment
      const options = {
        key: order.key, 
        amount: order.amount,
        currency: order.currency,
        name: "JaiChat Wallet",
        description: "Add money to wallet",
        order_id: order.id,
        handler: async function (response: any) {
          try {
            await updateDoc(doc(db, 'users', user.uid), {
              walletBalance: increment(numAmount)
            });

            await addDoc(collection(db, 'transactions'), {
              userId: user.uid,
              type: 'deposit',
              amount: numAmount,
              status: 'completed',
              razorpay_payment_id: response.razorpay_payment_id,
              order_id: order.id,
              createdAt: serverTimestamp()
            });

            setAmount('');
            setShowAddMoney(false);
          } catch (e) {
            handleFirestoreError(e, OperationType.WRITE, 'transactions');
          } finally {
            setIsProcessing(false);
          }
        },
        prefill: {
          name: profile?.displayName,
          email: user.email,
        },
        theme: {
          color: "#07C160"
        }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', function (response: any) {
        alert("Payment failed: " + response.error.description);
        setIsProcessing(false);
      });
      rzp.open();

    } catch (error) {
      console.error("Deposit error:", error);
      alert(error instanceof Error ? error.message : "Payment failed");
      setIsProcessing(false);
    }
  };

  return (
    <div className="bg-[#f7f7f7] min-h-full pb-10">
      {/* Balance Card */}
      <div className="bg-primary p-8 text-white">
        <div className="flex justify-between items-start mb-8">
          <div>
            <p className="text-white/80 text-sm font-medium">Available Balance</p>
            <h2 className="text-4xl font-extrabold mt-1">₹{profile?.walletBalance?.toLocaleString() || '0'}</h2>
          </div>
          <div className="bg-white/20 p-3 rounded-2xl backdrop-blur-md">
            <WalletIcon size={28} />
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <button 
            onClick={() => setShowAddMoney(true)}
            className="flex items-center justify-center gap-2 bg-white text-primary py-3 rounded-xl font-bold hover:bg-gray-100 transition-colors shadow-lg active:scale-95"
          >
            <Plus size={20} />
            Add Money
          </button>
          <button 
            onClick={() => navigate('/scan')}
            className="flex items-center justify-center gap-2 bg-white/20 border border-white/30 text-white py-3 rounded-xl font-bold hover:bg-white/30 transition-colors active:scale-95"
          >
            <QrCode size={20} />
            Scan to Pay
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex justify-around p-6 bg-white shadow-sm -mt-2 rounded-t-3xl relative z-10">
        <div className="flex flex-col items-center gap-2">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center">
            <ArrowUpRight size={24} />
          </div>
          <span className="text-xs font-semibold text-gray-600">Send</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="w-12 h-12 bg-green-50 text-green-600 rounded-full flex items-center justify-center">
            <ArrowDownLeft size={24} />
          </div>
          <span className="text-xs font-semibold text-gray-600">Receive</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-full flex items-center justify-center">
            <Plus size={24} />
          </div>
          <span className="text-xs font-semibold text-gray-600">Bill Pay</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center">
            <Plus size={24} />
          </div>
          <span className="text-xs font-semibold text-gray-600">Topup</span>
        </div>
      </div>

      {/* Transactions */}
      <div className="mt-6 px-4">
        <div className="flex items-center gap-2 mb-4">
          <History size={18} className="text-gray-400" />
          <h3 className="font-bold text-gray-900">Recent Transactions</h3>
        </div>
        <div className="space-y-3">
          {transactions.map((tx) => (
            <motion.div 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              key={tx.id} 
              className="bg-white p-4 rounded-2xl flex items-center gap-4 shadow-sm border border-gray-100"
            >
              <div className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center",
                tx.type === 'deposit' ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600"
              )}>
                {tx.type === 'deposit' ? <Plus size={20} /> : <ArrowUpRight size={20} />}
              </div>
              <div className="flex-1">
                <p className="font-bold text-sm capitalize">{tx.type}</p>
                <p className="text-[10px] text-gray-400 font-medium">
                  {tx.createdAt?.toDate ? tx.createdAt.toDate().toLocaleString() : 'Processing...'}
                </p>
              </div>
              <div className="text-right">
                <p className={cn(
                  "font-bold text-sm",
                  tx.type === 'deposit' ? "text-green-600" : "text-red-600"
                )}>
                  {tx.type === 'deposit' ? '+' : '-'} ₹{tx.amount}
                </p>
                <p className="text-[10px] text-gray-400 font-medium">{tx.status}</p>
              </div>
            </motion.div>
          ))}
          {transactions.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              <p className="text-sm">No transaction history found</p>
            </div>
          )}
        </div>
      </div>

      {/* Add Money Modal */}
      {showAddMoney && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowAddMoney(false)} />
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="relative w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl"
          >
            <h3 className="text-xl font-bold mb-4">Add Money to Wallet</h3>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold">₹</span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full bg-gray-50 border-0 rounded-2xl p-4 pl-8 focus:ring-2 focus:ring-primary/50 text-2xl font-bold"
              />
            </div>
            <div className="grid grid-cols-3 gap-2 mt-4">
              {[100, 500, 1000].map(val => (
                <button 
                  key={val}
                  onClick={() => setAmount(val.toString())}
                  className="py-2 bg-gray-50 border border-gray-100 rounded-xl text-sm font-bold hover:bg-gray-100"
                >
                  +₹{val}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button 
                onClick={() => setShowAddMoney(false)}
                className="px-4 py-2 font-bold text-gray-500"
              >
                Cancel
              </button>
              <button 
                onClick={handleDeposit}
                disabled={isProcessing}
                className="px-8 py-2 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 disabled:opacity-50 flex items-center gap-2"
              >
                {isProcessing ? 'Processing...' : 'Add Money'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
