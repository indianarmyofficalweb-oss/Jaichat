import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Navigation, Map as MapIcon, Layers, Search, Crosshair, Share2, X } from 'lucide-react';
import { collection, onSnapshot, setDoc, doc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

// Use CDN URLs for leaflet markers to avoid build issues with image imports
const markerIcon = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png';
const markerIconRetina = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png';
const markerShadow = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIconRetina,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  tooltipAnchor: [16, -28],
  shadowSize: [41, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

// Custom Nova Icon
const novaIcon = new L.Icon({
  iconUrl: 'https://cdn-icons-png.flaticon.com/512/684/684908.png',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});

// User Marker Icon
const userIcon = new L.DivIcon({
  className: 'custom-div-icon',
  html: `<div style="background-color: #3b82f6; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 10px rgba(59, 130, 246, 0.5);"></div>`,
  iconSize: [12, 12],
  iconAnchor: [6, 6]
});

interface Location {
  id: string;
  name: string;
  type: 'shop' | 'user' | 'hub' | 'search';
  lat: number;
  lng: number;
  description: string;
}

interface SharedLocation {
  userId: string;
  userName: string;
  photoURL: string;
  lat: number;
  lng: number;
  updatedAt: any;
}

const INITIAL_POS: [number, number] = [28.6139, 77.2090]; // New Delhi

function ChangeView({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

export default function NovaMap() {
  const { user, profile } = useStore();
  const [position, setPosition] = useState<[number, number]>(INITIAL_POS);
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [sharedUsers, setSharedUsers] = useState<SharedLocation[]>([]);
  const [searchResults, setSearchResults] = useState<Location[]>([]);
  const [locations, setLocations] = useState<Location[]>([
    { id: '1', name: 'JaiChat HQ', type: 'hub', lat: 28.6500, lng: 77.2300, description: 'The center of it all.' },
    { id: '2', name: 'Tech Nova Store', type: 'shop', lat: 28.6200, lng: 77.1800, description: 'Get the latest JaiChat gear.' },
    { id: '3', name: 'Moment Cafe', type: 'shop', lat: 28.6100, lng: 77.2100, description: 'Coffee and Chats.' },
  ]);

  // Real-time location sharing sync
  useEffect(() => {
    const q = collection(db, 'userLocations');
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const users: SharedLocation[] = [];
      snapshot.forEach((doc) => {
        if (doc.id !== user?.uid) {
          users.push(doc.data() as SharedLocation);
        }
      });
      setSharedUsers(users);
    });

    return () => unsubscribe();
  }, [user]);

  // Handle Geolocation
  useEffect(() => {
    if (navigator.geolocation) {
      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const newPos: [number, number] = [pos.coords.latitude, pos.coords.longitude];
          setUserPos(newPos);
          if (isSharing && user) {
            updateSharingStatus(newPos);
          }
        },
        (err) => console.warn(err),
        { enableHighAccuracy: true }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    }
  }, [isSharing, user]);

  const updateSharingStatus = async (coords: [number, number]) => {
    if (!user) return;
    await setDoc(doc(db, 'userLocations', user.uid), {
      userId: user.uid,
      userName: profile?.displayName || 'User',
      photoURL: profile?.photoURL || '',
      lat: coords[0],
      lng: coords[1],
      updatedAt: serverTimestamp()
    });
  };

  const handleToggleSharing = async () => {
    if (!user) return alert("Please log in to share location");
    
    if (isSharing) {
      await deleteDoc(doc(db, 'userLocations', user.uid));
      setIsSharing(false);
    } else {
      if (userPos) {
        await updateSharingStatus(userPos);
        setIsSharing(true);
        setPosition(userPos);
      } else {
        alert("Wait for GPS position...");
      }
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    try {
      const resp = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`);
      const data = await resp.json();
      
      if (data && data.length > 0) {
        const results = data.slice(0, 5).map((item: any) => ({
          id: `search-${item.place_id}`,
          name: item.display_name.split(',')[0],
          type: 'search',
          lat: parseFloat(item.lat),
          lng: parseFloat(item.lon),
          description: item.display_name
        }));
        
        setSearchResults(results);
        setPosition([results[0].lat, results[0].lng]);
      } else {
        alert("Location not found");
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleRecenter = () => {
    if (userPos) setPosition(userPos);
  };

  return (
    <div className="h-full relative overflow-hidden bg-gray-900 border-x border-gray-100 flex flex-col">
      {/* Search Overlay */}
      <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-col gap-2">
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="flex-1 bg-white/90 backdrop-blur rounded-2xl shadow-xl border border-white/20 px-4 py-3 flex items-center gap-3">
            <Search size={18} className={isSearching ? "text-primary animate-pulse" : "text-gray-400"} />
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Nova Map..." 
              className="bg-transparent border-none focus:outline-none text-sm w-full font-medium"
            />
            {searchQuery && (
              <button 
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                }}
              >
                <X size={16} className="text-gray-400" />
              </button>
            )}
          </div>
          <button 
            type="button"
            onClick={handleRecenter}
            className="bg-white/90 backdrop-blur text-gray-900 p-3 rounded-2xl shadow-xl active:scale-95 transition-transform border border-white/20"
          >
            <Crosshair size={20} />
          </button>
        </form>

        <AnimatePresence>
          {isSharing && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="bg-blue-500/90 backdrop-blur text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 self-start shadow-lg border border-blue-400/50"
            >
              <div className="w-2 h-2 bg-white rounded-full animate-ping" />
              LIVE SHARING ACTIVE
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Map Container */}
      <div className="flex-1 h-full w-full">
        <MapContainer 
          center={position} 
          zoom={13} 
          scrollWheelZoom={true}
          style={{ height: "100%", width: "100%" }}
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          />
          
          <ChangeView center={position} />

          {/* Static Locations */}
          {locations.map((loc) => (
            <Marker key={loc.id} position={[loc.lat, loc.lng]} icon={novaIcon}>
              <Popup>
                <div className="p-2 min-w-[120px]">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="p-1 bg-primary/10 text-primary rounded-lg">
                      {loc.type === 'hub' ? <Layers size={14} /> : <MapPin size={14} />}
                    </span>
                    <h3 className="font-bold text-gray-900">{loc.name}</h3>
                  </div>
                  <p className="text-xs text-gray-500 mb-2">{loc.description}</p>
                  <button className="w-full py-1.5 bg-primary text-white text-[10px] font-bold rounded-lg uppercase tracking-wider">
                    Directions
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Search Results */}
          {searchResults.map((loc) => (
            <Marker key={loc.id} position={[loc.lat, loc.lng]}>
              <Popup>
                <div className="p-2">
                  <h3 className="font-bold text-gray-900">{loc.name}</h3>
                  <p className="text-[10px] text-gray-500">{loc.description}</p>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Shared Users */}
          {sharedUsers.map((u) => (
            <Marker key={u.userId} position={[u.lat, u.lng]} icon={userIcon}>
              <Popup>
                <div className="flex items-center gap-2 p-1">
                  <img src={u.photoURL || `https://ui-avatars.com/api/?name=${u.userName}`} className="w-6 h-6 rounded-full" />
                  <p className="font-bold text-xs">{u.userName}</p>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* My Position */}
          {userPos && (
            <Marker position={userPos} icon={userIcon}>
              <Popup>
                <p className="font-bold text-xs">You are here</p>
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>

      {/* Quick Filter Bar */}
      <div className="absolute bottom-6 left-4 right-4 z-[1000] flex justify-center">
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-white/90 backdrop-blur rounded-[2rem] p-4 shadow-2xl flex items-center gap-6 border border-white/20"
        >
          <button className="flex flex-col items-center gap-1 group">
            <div className="p-2 bg-primary/10 text-primary rounded-xl group-active:scale-90 transition-transform">
              <MapIcon size={20} />
            </div>
            <span className="text-[10px] font-bold text-gray-400 group-hover:text-primary uppercase tracking-tight">Main</span>
          </button>
          <div className="w-[1px] h-8 bg-gray-200" />
          
          <button 
            onClick={handleToggleSharing}
            className="flex flex-col items-center gap-1 group"
          >
            <div className={`p-2 rounded-xl transition-all ${isSharing ? 'bg-blue-500 text-white animate-pulse' : 'text-gray-400 hover:text-blue-500'}`}>
              <Share2 size={20} />
            </div>
            <span className={`text-[10px] font-bold uppercase tracking-tight ${isSharing ? 'text-blue-500' : 'text-gray-400'}`}>
              {isSharing ? 'Sharing' : 'Share'}
            </span>
          </button>

          <button className="flex flex-col items-center gap-1 group">
            <div className="p-2 text-gray-400 group-hover:text-primary transition-colors">
              <Navigation size={20} />
            </div>
            <span className="text-[10px] font-bold text-gray-400 group-hover:text-primary uppercase tracking-tight">Nearby</span>
          </button>
          
          <button className="flex flex-col items-center gap-1 group">
            <div className="p-2 text-gray-400 group-hover:text-primary transition-colors">
              <Layers size={20} />
            </div>
            <span className="text-[10px] font-bold text-gray-400 group-hover:text-primary uppercase tracking-tight">Hubs</span>
          </button>
        </motion.div>
      </div>
    </div>
  );
}

