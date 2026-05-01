import { useState, useEffect } from 'react';
import { collection, query, onSnapshot, addDoc, serverTimestamp, doc, updateDoc, increment } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag, Search, Filter, ShoppingCart, X, CheckCircle2, Wallet, ArrowRight, Truck, Phone, MapPin, Hash, Plus, Camera, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AdBanner from '../components/AdBanner';

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  images: string[];
  category: string;
  stock: number;
  sellerId?: string;
  sellerMobile?: string;
}

export default function Shop() {
  const navigate = useNavigate();
  const { user, profile } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isOrdering, setIsOrdering] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  
  // Order Form State
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [orderForm, setOrderForm] = useState({
    name: profile?.displayName || '',
    mobile: '',
    pincode: '',
    address: ''
  });
  const [orderOtp, setOrderOtp] = useState('');
  const [sentOtp, setSentOtp] = useState<string | null>(null);

  // Seller Form State
  const [showSellModal, setShowSellModal] = useState(false);
  const [sellForm, setSellForm] = useState({
    name: '',
    price: '',
    description: '',
    category: 'Electronics',
    mobile: '',
    images: ['', '', '', '']
  });
  const [sellOtp, setSellOtp] = useState('');
  const [sentSellOtp, setSentSellOtp] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'products'));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      if (snapshot.empty) {
        const initialProducts = [
          { name: "JaiChat Pro Headphones", description: "High-quality wireless headphones.", price: 2999, category: "Electronics", images: ["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=60"], stock: 10, sellerId: 'admin' },
          { name: "Smart Watch V2", description: "Track your health and chats effortlessly.", price: 4500, category: "Electronics", images: ["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=60"], stock: 5, sellerId: 'admin' },
          { name: "Minimalist Backpack", description: "Sleek design for your daily commute.", price: 1500, category: "Accessories", images: ["https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&auto=format&fit=crop&q=60"], stock: 15, sellerId: 'admin' },
          { name: "Eco Coffee Mug", description: "Keep your drinks hot while you chat.", price: 499, category: "Lifestyle", images: ["https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&auto=format&fit=crop&q=60"], stock: 20, sellerId: 'admin' },
        ];
        for (const p of initialProducts) {
          await addDoc(collection(db, 'products'), p);
        }
      } else {
        setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
        setLoading(false);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'products');
    });

    return () => unsubscribe();
  }, []);

  const handleSendOrderOtp = async () => {
    if (!orderForm.mobile || orderForm.mobile.length < 10) return alert("Enter valid mobile number");
    
    try {
      const response = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: orderForm.mobile, type: 'Order' })
      });
      const data = await response.json();
      setSentOtp(data.otp);
      if (data.simulated) {
        alert(`(SIMULATED) OTP for Order: ${data.otp}\nReason: ${data.message}`);
      } else {
        alert("Real OTP sent to your phone!");
      }
    } catch (e) {
      console.error(e);
      alert("Failed to send OTP.");
    }
  };

  const handlePlaceOrder = async () => {
    if (!user || !selectedProduct || isOrdering) return;
    if (orderOtp !== sentOtp) return alert("Invalid OTP");

    setIsOrdering(true);
    try {
      await addDoc(collection(db, 'orders'), {
        userId: user.uid,
        productId: selectedProduct.id,
        productName: selectedProduct.name,
        amount: selectedProduct.price,
        status: 'pending',
        paymentMethod: 'COD',
        deliveryDetails: orderForm,
        createdAt: serverTimestamp()
      });

      setOrderSuccess(true);
      setTimeout(() => {
        setOrderSuccess(false);
        setSelectedProduct(null);
        setShowOrderForm(false);
        setSentOtp(null);
        setOrderOtp('');
      }, 2000);

    } catch (e) {
      console.error(e);
      alert("Order placement failed.");
    } finally {
      setIsOrdering(false);
    }
  };

  const handleSendSellOtp = async () => {
    if (!sellForm.mobile || sellForm.mobile.length < 10) return alert("Enter valid mobile number");
    
    try {
      const response = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: sellForm.mobile, type: 'Listing' })
      });
      const data = await response.json();
      setSentSellOtp(data.otp);
      if (data.simulated) {
        alert(`(SIMULATED) OTP for Listing: ${data.otp}\nReason: ${data.message}`);
      } else {
        alert("Real OTP sent to your phone!");
      }
    } catch (e) {
      console.error(e);
      alert("Failed to send OTP.");
    }
  };

  const handleListing = async () => {
    if (!user || isOrdering) return;
    if (sellOtp !== sentSellOtp) return alert("Invalid OTP");
    if (!sellForm.name || !sellForm.price) return alert("Fill all details");

    setIsOrdering(true);
    try {
      const filteredImages = sellForm.images.filter(img => img.trim() !== '');
      if (filteredImages.length === 0) {
        filteredImages.push("https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=60");
      }

      await addDoc(collection(db, 'products'), {
        name: sellForm.name,
        price: Number(sellForm.price),
        description: sellForm.description,
        category: sellForm.category,
        images: filteredImages,
        sellerId: user.uid,
        sellerMobile: sellForm.mobile,
        stock: 1,
        createdAt: serverTimestamp()
      });

      alert("Product listed successfully!");
      setShowSellModal(false);
      setSellForm({
        name: '',
        price: '',
        description: '',
        category: 'Electronics',
        mobile: '',
        images: ['', '', '', '']
      });
      setSentSellOtp(null);
      setSellOtp('');
    } catch (e) {
      console.error(e);
      alert("Listing failed.");
    } finally {
      setIsOrdering(false);
    }
  };

  return (
    <div className="bg-gray-50 min-h-full pb-24">
      {/* Search Header */}
      <div className="bg-white px-4 py-3 sticky top-0 z-10 border-b border-gray-100 flex gap-3">
        <div className="flex-1 bg-gray-100 rounded-xl px-3 py-2 flex items-center gap-2">
          <Search size={18} className="text-gray-400" />
          <input 
            type="text" 
            placeholder="Search products..." 
            className="bg-transparent border-none focus:outline-none text-sm w-full"
          />
        </div>
        <button 
          onClick={() => navigate('/visual-shop')}
          className="p-2 bg-gradient-to-tr from-primary to-blue-600 text-white rounded-xl shadow-lg flex items-center gap-2 px-3"
        >
          <Sparkles size={18} />
          <span className="text-[10px] font-bold">Visual</span>
        </button>
        <button 
          onClick={() => setShowSellModal(true)}
          className="p-2 bg-primary text-white rounded-xl shadow-lg shadow-primary/20 flex items-center gap-1 px-4"
        >
          <Plus size={18} />
          <span className="text-xs font-bold">Sell</span>
        </button>
      </div>

      {loading ? (
        <div className="p-10 text-center">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-gray-500 text-sm">Loading shop...</p>
        </div>
      ) : (
        <div className="p-4">
          <AdBanner format="banner" />
          <div className="grid grid-cols-2 gap-4">
            {products.map((product) => (
              <motion.div
                key={product.id}
                whileHover={{ y: -4 }}
                onClick={() => setSelectedProduct(product)}
                className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 flex flex-col cursor-pointer"
              >
                <div className="aspect-square bg-gray-100 relative group overflow-hidden">
                  <img 
                    src={product.images && product.images.length > 0 ? product.images[0] : 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=60'} 
                    alt={product.name} 
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                  <div className="absolute top-2 left-2 px-2 py-1 bg-white/90 backdrop-blur rounded-lg text-[10px] font-bold text-primary shadow-sm uppercase tracking-wider">
                    {product.category}
                  </div>
                </div>
                <div className="p-3 flex-1 flex flex-col">
                  <h3 className="font-bold text-gray-900 text-sm line-clamp-1">{product.name}</h3>
                  <div className="mt-auto flex items-center justify-between">
                    <span className="font-bold text-primary text-sm">₹{product.price}</span>
                    <div className="p-1.5 bg-primary/10 text-primary rounded-lg text-[10px] font-bold">
                      COD
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Product Detail Modal */}
      <AnimatePresence>
        {selectedProduct && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isOrdering && setSelectedProduct(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="relative w-full max-w-md bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              {!showOrderForm ? (
                <>
                  <div className="relative aspect-square">
                    <img 
                      src={selectedProduct.images && selectedProduct.images.length > 0 ? selectedProduct.images[0] : 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=60'} 
                      alt="" 
                      className="w-full h-full object-cover" 
                    />
                    <button 
                      onClick={() => setSelectedProduct(null)}
                      className="absolute top-6 left-6 p-2 bg-black/20 hover:bg-black/40 backdrop-blur rounded-2xl text-white transition-colors"
                    >
                      <X size={24} />
                    </button>
                  </div>

                  <div className="p-8">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <span className="text-xs font-bold text-primary uppercase tracking-widest">{selectedProduct.category}</span>
                        <h2 className="text-2xl font-bold text-gray-900 mt-1">{selectedProduct.name}</h2>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-primary">₹{selectedProduct.price}</p>
                        <p className="text-[10px] text-gray-400 mt-1">Cash on Delivery</p>
                      </div>
                    </div>

                    <p className="text-gray-500 text-sm leading-relaxed mb-8">
                      {selectedProduct.description}
                    </p>

                    <button
                      onClick={() => setShowOrderForm(true)}
                      className="w-full py-4 bg-primary text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-3 transition-all shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-95"
                    >
                      Order Now (COD)
                      <ArrowRight size={20} />
                    </button>
                  </div>
                </>
              ) : (
                <div className="p-8">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-bold text-gray-900">Delivery Details</h2>
                    <button onClick={() => setShowOrderForm(false)} className="text-gray-400">
                      <X size={24} />
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border border-gray-100">
                      <Phone size={18} className="text-gray-400" />
                      <input 
                        type="text" 
                        placeholder="Mobile Number" 
                        value={orderForm.mobile}
                        onChange={(e) => setOrderForm({...orderForm, mobile: e.target.value})}
                        className="bg-transparent border-none focus:outline-none w-full text-sm"
                      />
                      {!sentOtp ? (
                        <button onClick={handleSendOrderOtp} className="text-xs font-bold text-primary shrink-0">Send OTP</button>
                      ) : (
                        <span className="text-[10px] text-green-500 font-bold uppercase tracking-widest">Sent</span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border border-gray-100">
                      <Hash size={18} className="text-gray-400" />
                      <input 
                        type="text" 
                        placeholder="Enter 4-digit OTP" 
                        value={orderOtp}
                        onChange={(e) => setOrderOtp(e.target.value)}
                        className="bg-transparent border-none focus:outline-none w-full text-sm"
                      />
                    </div>

                    <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border border-gray-100">
                      <ShoppingBag size={18} className="text-gray-400" />
                      <input 
                        type="text" 
                        placeholder="Full Name" 
                        value={orderForm.name}
                        onChange={(e) => setOrderForm({...orderForm, name: e.target.value})}
                        className="bg-transparent border-none focus:outline-none w-full text-sm"
                      />
                    </div>

                    <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border border-gray-100">
                      <MapPin size={18} className="text-gray-400" />
                      <input 
                        type="text" 
                        placeholder="Pin Code" 
                        value={orderForm.pincode}
                        onChange={(e) => setOrderForm({...orderForm, pincode: e.target.value})}
                        className="bg-transparent border-none focus:outline-none w-full text-sm"
                      />
                    </div>

                    <textarea 
                      placeholder="Full Address" 
                      value={orderForm.address}
                      onChange={(e) => setOrderForm({...orderForm, address: e.target.value})}
                      className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 text-sm focus:outline-none focus:ring-1 focus:ring-primary h-24"
                    />

                    <button
                      onClick={handlePlaceOrder}
                      disabled={isOrdering || orderSuccess || !sentOtp || !orderOtp}
                      className={`w-full py-4 rounded-2xl font-bold text-lg flex items-center justify-center gap-3 transition-all shadow-xl shadow-primary/20 mt-4 ${
                        orderSuccess ? 'bg-green-500 text-white' : 'bg-primary text-white disabled:opacity-50'
                      }`}
                    >
                      {isOrdering ? (
                        <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : orderSuccess ? (
                        <>
                          <CheckCircle2 size={24} />
                          Order Placed!
                        </>
                      ) : (
                        <>
                          Confirm COD Order
                          <Truck size={20} />
                        </>
                      )}
                    </button>
                    
                    <p className="text-center text-[10px] text-gray-400 uppercase tracking-widest mt-4">
                      Pay Cash to delivery agent on arrival
                    </p>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Sell Modal */}
      <AnimatePresence>
        {showSellModal && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isOrdering && setShowSellModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="relative w-full max-w-md bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] max-h-[90vh] overflow-y-auto shadow-2xl p-8"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold text-gray-900">List Product</h2>
                <button onClick={() => setShowSellModal(false)} className="text-gray-400 p-2 hover:bg-gray-100 rounded-full">
                  <X size={24} />
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-4 gap-2">
                  {sellForm.images.map((img, idx) => (
                    <div key={idx} className="aspect-square bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl flex items-center justify-center relative overflow-hidden">
                      {img ? (
                        <img src={img} className="w-full h-full object-cover" />
                      ) : (
                        <Camera size={20} className="text-gray-300" />
                      )}
                      <input 
                        type="text" 
                        placeholder="Image URL" 
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        onChange={(e) => {
                          const newImgs = [...sellForm.images];
                          newImgs[idx] = e.target.value;
                          setSellForm({...sellForm, images: newImgs});
                        }}
                      />
                    </div>
                  ))}
                </div>

                <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100 flex items-center gap-3">
                  <ShoppingBag size={18} className="text-gray-400" />
                  <input 
                    type="text" 
                    placeholder="Product Name" 
                    value={sellForm.name}
                    onChange={(e) => setSellForm({...sellForm, name: e.target.value})}
                    className="bg-transparent border-none focus:outline-none w-full text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100 flex items-center gap-3">
                    <Wallet size={18} className="text-gray-400" />
                    <input 
                      type="number" 
                      placeholder="Price" 
                      value={sellForm.price}
                      onChange={(e) => setSellForm({...sellForm, price: e.target.value})}
                      className="bg-transparent border-none focus:outline-none w-full text-sm"
                    />
                  </div>
                  <select 
                    className="bg-gray-50 p-3 rounded-2xl border border-gray-100 text-sm focus:outline-none"
                    value={sellForm.category}
                    onChange={(e) => setSellForm({...sellForm, category: e.target.value})}
                  >
                    <option>Electronics</option>
                    <option>Accessories</option>
                    <option>Lifestyle</option>
                    <option>Other</option>
                  </select>
                </div>

                <textarea 
                  placeholder="Product Description" 
                  value={sellForm.description}
                  onChange={(e) => setSellForm({...sellForm, description: e.target.value})}
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 text-sm focus:outline-none h-24"
                />

                <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border border-gray-100">
                  <Phone size={18} className="text-gray-400" />
                  <input 
                    type="text" 
                    placeholder="Your Mobile Number" 
                    value={sellForm.mobile}
                    onChange={(e) => setSellForm({...sellForm, mobile: e.target.value})}
                    className="bg-transparent border-none focus:outline-none w-full text-sm"
                  />
                  {!sentSellOtp ? (
                    <button onClick={handleSendSellOtp} className="text-xs font-bold text-primary shrink-0">Send OTP</button>
                  ) : (
                    <span className="text-[10px] text-green-500 font-bold uppercase tracking-widest">Sent</span>
                  )}
                </div>

                <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border border-gray-100">
                  <Hash size={18} className="text-gray-400" />
                  <input 
                    type="text" 
                    placeholder="Enter 4-digit OTP" 
                    value={sellOtp}
                    onChange={(e) => setSellOtp(e.target.value)}
                    className="bg-transparent border-none focus:outline-none w-full text-sm"
                  />
                </div>

                <button
                  onClick={handleListing}
                  disabled={isOrdering || !sentSellOtp || !sellOtp}
                  className="w-full py-4 bg-primary text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-3 transition-all shadow-xl shadow-primary/20 mt-4 disabled:opacity-50"
                >
                  {isOrdering ? (
                    <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      List Product
                      <ArrowRight size={20} />
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

