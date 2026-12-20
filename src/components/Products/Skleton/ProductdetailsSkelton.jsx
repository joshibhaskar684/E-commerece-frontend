import React from "react";

// Loading placeholder shaped like the product details page
export default function ProductSkeleton() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="h-9 bg-yellow-400" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 animate-pulse">
        {/* Breadcrumbs */}
        <div className="mb-5 h-3 w-56 rounded-full bg-foreground/10" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Image Gallery */}
          <div className="lg:col-span-6 space-y-3">
            <div className="aspect-square w-full rounded-2xl bg-foreground/10" />
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="h-16 w-16 sm:h-20 sm:w-20 rounded-lg bg-foreground/10" />
              ))}
            </div>
          </div>

          {/* Product Info */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-3">
              <div className="h-3 w-24 rounded-full bg-foreground/10" />
              <div className="h-8 w-full rounded-lg bg-foreground/10" />
              <div className="h-8 w-2/3 rounded-lg bg-foreground/10" />
              <div className="h-5 w-32 rounded-full bg-foreground/10" />
              <div className="h-10 w-48 rounded-lg bg-foreground/10" />
            </div>

            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 p-5 space-y-4">
              <div className="flex gap-3">
                <div className="h-12 flex-1 rounded-full bg-foreground/10" />
                <div className="h-12 flex-1 rounded-full bg-foreground/10" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((item) => (
                  <div key={item} className="h-10 rounded-lg bg-foreground/10" />
                ))}
              </div>
            </div>

            <div className="h-28 rounded-2xl bg-foreground/10" />
          </div>
        </div>

        {/* Description & Ratings */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 h-40 rounded-xl bg-foreground/10" />
          <div className="lg:col-span-4 h-40 rounded-2xl bg-foreground/10" />
        </div>
      </div>
    </div>
  );
}
