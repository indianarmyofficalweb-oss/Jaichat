import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import Razorpay from "razorpay";
import twilio from "twilio";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Lazy initialize Razorpay
let razorpay: Razorpay | null = null;
function getRazorpay() {
  if (!razorpay) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      console.warn("Razorpay keys missing. Payment features will be limited to simulator.");
      return null;
    }
    razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
  }
  return razorpay;
}

// Lazy initialize Twilio
let twilioClient: any = null;
function getTwilio() {
  if (!twilioClient) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    
    // Check if keys are missing or still set to placeholders
    if (!sid || !token || !sid.startsWith('AC') || sid.includes('YOUR_')) {
      console.warn("Twilio credentials missing or invalid. SMS features will be limited to simulator.");
      return null;
    }

    try {
      twilioClient = twilio(sid, token);
    } catch (error) {
      console.error("Failed to initialize Twilio client:", error);
      return null;
    }
  }
  return twilioClient;
}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
    },
  });

  const PORT = 3000;

  app.use(express.json());

  // Socket.io logic
  const users = new Map();

  io.on("connection", (socket) => {
    console.log("A user connected:", socket.id);

    socket.on("join", (userId) => {
      users.set(userId, socket.id);
      socket.join(userId);
      console.log(`User ${userId} joined with socket ${socket.id}`);
      io.emit("user-status", { userId, status: "online" });
    });

    socket.on("send-message", (data) => {
      const { to, message } = data;
      console.log(`Message from ${message.senderId} to ${to}`);
      // Send to the specific user's room
      socket.to(to).emit("new-message", message);
      // Also send to sender for multi-device sync if needed, 
      // but usually client handles local update.
    });

    socket.on("typing", (data) => {
      const { to, from, isTyping } = data;
      socket.to(to).emit("user-typing", { from, isTyping });
    });

    // WebRTC Signaling
    socket.on("call-user", (data) => {
      const { to, offer, from, name, type } = data;
      socket.to(to).emit("call-made", { offer, from, name, type });
    });

    socket.on("make-answer", (data) => {
      const { to, answer } = data;
      socket.to(to).emit("answer-made", { answer, from: socket.id });
    });

    socket.on("ice-candidate", (data) => {
      const { to, candidate } = data;
      socket.to(to).emit("ice-candidate", { candidate, from: socket.id });
    });

    socket.on("end-call", (data) => {
      const { to } = data;
      socket.to(to).emit("call-ended");
    });

    socket.on("disconnect", () => {
      let disconnectedUserId = null;
      for (const [userId, socketId] of users.entries()) {
        if (socketId === socket.id) {
          disconnectedUserId = userId;
          users.delete(userId);
          break;
        }
      }
      if (disconnectedUserId) {
        console.log(`User ${disconnectedUserId} disconnected`);
        io.emit("user-status", { userId: disconnectedUserId, status: "offline" });
      }
    });
  });

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Stripe Payment Intent (Stub)
  app.post("/api/create-payment-intent", async (req, res) => {
    const { amount, currency } = req.body;
    // In a real app, you'd use stripe here
    // const paymentIntent = await stripe.paymentIntents.create({...});
    res.json({ clientSecret: "mock_secret_" + Math.random() });
  });

  // Razorpay Order Creation
  app.post("/api/payment/create-order", async (req, res) => {
    const rzp = getRazorpay();
    const { amount, currency = "INR", simulate = false } = req.body;

    const createSimulatedOrder = () => ({
      id: "sim_order_" + Math.random().toString(36).slice(2),
      amount: amount * 100,
      currency,
      simulated: true,
      key: process.env.RAZORPAY_KEY_ID || "rzp_test_simulated"
    });

    // Fallback if Razorpay is not configured
    if (simulate || !rzp) {
      return res.json(createSimulatedOrder());
    }

    try {
      const order = await rzp.orders.create({
        amount: amount * 100,
        currency,
        receipt: `receipt_${Date.now()}`,
      });
      res.json({ ...order, key: process.env.RAZORPAY_KEY_ID });
    } catch (error) {
      console.error("Razorpay Order Error:", error);
      // If payment creation fails (e.g. auth error), fallback to simulation so the app doesn't break
      console.warn("Falling back to simulated order due to Razorpay error.");
      res.json(createSimulatedOrder());
    }
  });

  // OTP Sending Route
  app.post("/api/otp/send", async (req, res) => {
    const { mobile, type } = req.body;
    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    const twilio = getTwilio();
    const fromPhone = process.env.TWILIO_PHONE_NUMBER;

    console.log(`Sending ${type} OTP: ${otp} to ${mobile}`);

    if (!twilio || !fromPhone) {
      return res.json({ 
        success: true, 
        otp, 
        simulated: true,
        message: "Twilio not configured. Using simulated OTP." 
      });
    }

    try {
      await twilio.messages.create({
        body: `Your JaiChat ${type} OTP is ${otp}. Please do not share this with anyone.`,
        from: fromPhone,
        to: mobile.startsWith('+') ? mobile : `+91${mobile}` // Defaulting to India if no code
      });
      res.json({ success: true, otp, simulated: false });
    } catch (error) {
      console.error("Twilio Error:", error);
      res.json({ 
        success: true, 
        otp, 
        simulated: true, 
        message: "SMS failed to send. Using simulated OTP." 
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
