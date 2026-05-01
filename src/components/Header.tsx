import { Search, Plus } from 'lucide-react';

interface HeaderProps {
  title: string;
}

export default function Header({ title }: HeaderProps) {
  return (
    <header className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200 sticky top-0 z-40">
      <h1 className="text-lg font-bold">{title}</h1>
      <div className="flex items-center gap-4">
        <button className="text-gray-700 hover:text-primary transition-colors">
          <Search size={22} />
        </button>
        <button className="text-gray-700 hover:text-primary transition-colors">
          <Plus size={22} />
        </button>
      </div>
    </header>
  );
}
