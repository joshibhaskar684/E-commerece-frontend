"use client"

import Link from "next/link";
import { SearchX } from "lucide-react";

// Empty state for product lists, styled like the empty cart
export default function ProductNotFoundCard({ title = "No products found", message, actionHref = "/products", actionLabel = "Browse all products" }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 dark:border-gray-800 bg-background px-4 py-16 text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-gray-50 dark:bg-gray-800/30 ring-8 ring-gray-50/50 dark:ring-gray-800/10">
        <SearchX className="h-12 w-12 text-gray-300 dark:text-gray-600" strokeWidth={1.5} />
      </div>

      <h2 className="mb-2 text-2xl font-bold tracking-tight text-foreground">{title}</h2>
      <p className="mb-8 max-w-sm text-sm text-gray-500 dark:text-gray-400">
        {message || "We couldn't find anything here. Try another category or check back soon."}
      </p>

      <Link
        href={actionHref}
        className="inline-flex items-center justify-center rounded-full bg-yellow-400 hover:bg-yellow-500 px-6 py-2.5 text-sm font-semibold text-black shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500/50"
      >
        {actionLabel}
      </Link>
    </div>
  );
}
