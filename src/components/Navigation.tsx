import { Link, useLocation } from 'react-router-dom';
import { MessageSquare, Map as MapIcon, PlayCircle, User, ShoppingBag } from 'lucide-react';
import { cn } from './utils';

export default function Navigation() {
  const location = useLocation();

  const navItems = [
    { name: 'Chats', path: '/chats', icon: MessageSquare },
    { name: 'Reels', path: '/reels', icon: PlayCircle },
    { name: 'Nova Map', path: '/map', icon: MapIcon },
    { name: 'Shop', path: '/shop', icon: ShoppingBag },
    { name: 'Me', path: '/profile', icon: User },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-gray-50 border-t border-gray-200 flex justify-around py-2 px-4 z-50">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = location.pathname.startsWith(item.path);
        return (
          <Link
            key={item.path}
            to={item.path}
            className={cn(
              "flex flex-col items-center gap-1 flex-1 transition-colors",
              isActive ? "text-primary" : "text-gray-500 hover:text-gray-700"
            )}
          >
            <Icon size={24} strokeWidth={isActive ? 2.5 : 2} />
            <span className="text-[10px] font-medium">{item.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}
