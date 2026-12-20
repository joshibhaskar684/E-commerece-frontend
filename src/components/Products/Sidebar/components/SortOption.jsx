import { ArrowUpDown } from 'lucide-react'

export const SORT_OPTIONS = [
  { value: '', label: 'Relevance' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'discount', label: 'Biggest Discount' },
]

// Sort pill; the products API has no sort parameter, so the page sorts the loaded results
export default function SortOption({ sortOption, setSortOption }) {
  return (
    <div className="relative">
      <ArrowUpDown className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500 dark:text-gray-400" />
      <select
        aria-label="Sort products"
        value={sortOption || ''}
        onChange={(e) => setSortOption?.(e.target.value || null)}
        className="rounded-full border border-gray-200 dark:border-gray-800 bg-background py-2 pl-10 pr-8 text-sm font-medium cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500 transition-colors"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}
