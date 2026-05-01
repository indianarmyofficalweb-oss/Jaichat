import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { motion } from 'framer-motion';
import { LogIn } from 'lucide-react';

export default function Login() {
  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-white p-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm space-y-8 text-center"
      >
        <div className="flex flex-col items-center space-y-4">
          <div className="w-20 h-20 bg-primary rounded-3xl flex items-center justify-center text-white text-4xl font-bold shadow-lg shadow-primary/20">
            J
          </div>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">JaiChat</h1>
            <p className="text-gray-500 mt-2">Connect with friends, share moments, and more.</p>
          </div>
        </div>

        <button
          onClick={handleLogin}
          className="w-full flex items-center justify-center gap-3 py-4 px-6 bg-white border border-gray-200 rounded-xl font-semibold text-gray-700 hover:bg-gray-50 transition-all shadow-sm active:scale-[0.98]"
        >
          <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
          Continue with Google
        </button>

        <p className="text-xs text-gray-400 mt-8">
          By continuing, you agree to JaiChat's Terms of Service and Privacy Policy.
        </p>
      </motion.div>
    </div>
  );
}
