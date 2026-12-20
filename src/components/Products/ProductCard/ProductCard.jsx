import Link from "next/link";

const formatPrice = (value) =>
  `₹${(Number(value) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

// Product tile used on the products and search pages, styled like the cart item cards
export default function ProductCard({ product }) {
  const price = Number(product?.price) || 0;
  const originalPrice = Number(product?.originalPrice) || 0;
  const discount =
    originalPrice > price && price > 0
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : 0;
  const imageSrc = product?.image || product?.images?.[0] || "/placeholder-image.jpg";

  return (
    <Link
      href={`/products/${product?.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800 bg-background hover:shadow-md transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500/50"
    >
      <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-gray-50 dark:bg-gray-900 p-5">
        <img
          alt={product?.name || "Product"}
          src={imageSrc}
          className="max-h-full max-w-full object-contain mix-blend-multiply dark:mix-blend-normal transition-transform duration-300 group-hover:scale-105"
        />
        {discount > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-yellow-400 px-2 py-0.5 text-[11px] font-bold text-black shadow-sm">
            {discount}% OFF
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        {/* Brand */}
        <p className="mb-1 line-clamp-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {product?.brand || "Brand"}
        </p>

        {/* Name */}
        <h2 className="line-clamp-2 break-words text-sm sm:text-base font-semibold leading-snug group-hover:underline underline-offset-2">
          {product?.name}
        </h2>

        {/* Price section */}
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-3">
          <span className="text-base sm:text-lg font-bold tabular-nums">{formatPrice(price)}</span>
          {originalPrice > price && (
            <span className="text-xs sm:text-sm text-gray-400 line-through tabular-nums">
              {formatPrice(originalPrice)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
