import React from 'react';
import { SearchX } from 'lucide-react';

interface EmptyStateProps {
  onClearFilters: () => void;
  message?: string;
}

export function EmptyState({ onClearFilters, message = "We couldn't find any results matching your search." }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full p-12 text-center">
      <div className="w-24 h-24 bg-brand-orange-light/50 rounded-full flex items-center justify-center mb-6">
        <SearchX className="w-12 h-12 text-brand-orange" />
      </div>
      <h3 className="text-xl font-semibold text-gray-900 mb-2">No results found</h3>
      <p className="text-gray-500 max-w-md mb-8">{message}</p>
      <button 
        onClick={onClearFilters}
        className="px-6 py-2.5 bg-white border border-gray-200 text-gray-700 font-medium rounded-xl hover:bg-gray-50 hover:text-brand-orange transition-colors shadow-sm"
      >
        Clear Filters
      </button>
    </div>
  );
}
