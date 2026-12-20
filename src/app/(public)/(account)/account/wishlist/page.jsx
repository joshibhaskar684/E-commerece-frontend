"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Cookies from "js-cookie";
import { useDispatch, useSelector } from "react-redux";
import {
  Heart,
  Trash2,
  ShoppingCart,
  ChevronRight,
  ArrowRight,
  ShieldCheck,
  Truck,
  RotateCcw
} from "lucide-react";
import { CartSkeltonLoader } from "@/components/Cart/CartSkeltonLoader";
import { GetWishlist, RemoveFromWishlist } from "@/redux-store/wishList/action";
import { AddToCartRequest } from "@/redux-store/cart/action";

const EMPTY_ITEMS = [];

const formatCurrency = (amount) =>
  `₹${(Number(amount) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full bg-yellow-400 hover:bg-yellow-500 active:scale-[0.99] text-black font-semibold shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500/50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";
const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full border border-gray-200 dark:border-gray-800 font-medium hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";

export default function WishlistPage() {
  const dispatch = useDispatch();

  const items = useSelector((state) => state?.WishlistReducer?.items ?? EMPTY_ITEMS);
  const isLoaded = useSelector((state) => state?.WishlistReducer?.isLoaded);
  const [movingId, setMovingId] = useState(null);

  useEffect(() => {
    dispatch(GetWishlist({ usertoken: Cookies.get("usertoken") }));
  }, [dispatch]);

  const handleRemove = (productId) => {
    dispatch(RemoveFromWishlist({ usertoken: Cookies.get("usertoken"), productId }));
  };

  // Adds the product to the cart (the cart action shows its own toast), then drops it from the wishlist
  const handleMoveToCart = async (item) => {
    const usertoken = Cookies.get("usertoken");
    setMovingId(item.productId);
    try {
      const res = await dispatch(
        AddToCartRequest({
          productId: item.productId,
          quantity: 1,
          productName: item.name,
          productImage: item.image,
          price: item.price,
          usertoken,
        })
      );
      if (res?.success) {
        await dispatch(RemoveFromWishlist({ usertoken, productId: item.productId, silent: true }));
      }
    } finally {
      setMovingId(null);
    }
  };

  const { totalValue, totalSavings } = useMemo(
    () =>
      items.reduce(
        (acc, item) => {
          const price = Number(item.price) || 0;
          const original = Number(item.originalPrice) || 0;
          acc.totalValue += price;
          if (original > price) acc.totalSavings += original - price;
          return acc;
        },
        { totalValue: 0, totalSavings: 0 }
      ),
    [items]
  );

  // Loading skeleton state (same as the cart page)
  if (!isLoaded) {
    return <CartSkeltonLoader />;
  }

  // Empty wishlist state, styled like the empty cart
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 py-16 text-center animate-in fade-in slide-in-from-bottom-4 duration-700 bg-background text-foreground">
        <div className="w-24 h-24 sm:w-32 sm:h-32 mb-6 bg-gray-50 dark:bg-gray-800/30 rounded-full flex items-center justify-center ring-8 ring-gray-50/50 dark:ring-gray-800/10">
          <Heart className="w-12 h-12 sm:w-14 sm:h-14 text-gray-300 dark:text-gray-600" strokeWidth={1.5} />
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-3">Your wishlist is empty</h2>
        <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400 mb-8 max-w-sm mx-auto">
          Tap the heart on any product to save it here for later.
        </p>
        <Link href="/products" className={`${primaryButtonClass} px-8 py-3 text-sm`}>
          Explore products
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* Promo strip in the brand yellow */}
      <div className="bg-yellow-400 text-black">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-medium">
          <Heart className="w-4 h-4 shrink-0" />
          <span>Save now, buy later · Free delivery on every order</span>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">

        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <nav className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-1.5">
              <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
              <ChevronRight className="w-3 h-3" />
              <Link href="/account/profile" className="hover:text-foreground transition-colors">My Account</Link>
              <ChevronRight className="w-3 h-3" />
              <span className="font-medium text-foreground">Wishlist</span>
            </nav>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">My Wishlist</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {items.length} {items.length === 1 ? "item" : "items"} saved for later
            </p>
          </div>

          <Link href="/products" className={`${secondaryButtonClass} px-4 py-2 text-sm self-start sm:self-auto`}>
            Continue shopping
          </Link>
        </div>

        {/* Layout: Items column + Summary column */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* Wishlist Items */}
          <section className="lg:col-span-8 flex flex-col gap-4" aria-label="Wishlist items">
            {items.map((item) => {
              const price = Number(item.price) || 0;
              const original = Number(item.originalPrice) || 0;
              const discount = original > price && price > 0 ? Math.round(((original - price) / original) * 100) : 0;
              const productHref = `/products/${item.productId}`;
              const isMoving = movingId === item.productId;

              return (
                <article
                  key={item.productId}
                  className={`group flex gap-4 sm:gap-5 p-3 sm:p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-background hover:shadow-md transition-all duration-200 ${
                    isMoving ? "opacity-60" : ""
                  }`}
                >
                  {/* Product Image */}
                  <Link
                    href={productHref}
                    className="w-24 h-24 sm:w-32 sm:h-32 shrink-0 rounded-lg bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-2 overflow-hidden"
                  >
                    <img
                      src={item.image || "/placeholder-image.jpg"}
                      alt={item.name}
                      className="max-h-full max-w-full object-contain mix-blend-multiply dark:mix-blend-normal group-hover:scale-105 transition-transform duration-300"
                    />
                  </Link>

                  {/* Product Details */}
                  <div className="flex-1 min-w-0 flex flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        {item.brand && (
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            {item.brand}
                          </p>
                        )}
                        <Link
                          href={productHref}
                          className="text-sm sm:text-base font-semibold leading-snug line-clamp-2 break-words hover:underline underline-offset-2"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm">
                          <span className="font-bold tabular-nums">{formatCurrency(price)}</span>
                          {original > price && (
                            <span className="text-xs text-gray-400 line-through tabular-nums">{formatCurrency(original)}</span>
                          )}
                          {discount > 0 && (
                            <span className="text-xs font-semibold text-green-600 dark:text-green-400">{discount}% off</span>
                          )}
                        </p>
                      </div>

                      {/* Remove Button */}
                      <button
                        onClick={() => handleRemove(item.productId)}
                        disabled={isMoving}
                        className="shrink-0 p-2 rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50 cursor-pointer"
                        title="Remove from wishlist"
                        aria-label={`Remove ${item.name} from wishlist`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Bottom Row */}
                    <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">
                        Saved {item.addedAt ? new Date(item.addedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}
                      </span>
                      <button
                        onClick={() => handleMoveToCart(item)}
                        disabled={isMoving}
                        className={`${primaryButtonClass} px-4 py-2 text-xs sm:text-sm`}
                      >
                        <ShoppingCart className="w-4 h-4" />
                        {isMoving ? "Moving..." : "Move to cart"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Summary Sidebar (same card as the cart summary) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-36 space-y-4">
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-5 sm:p-6">
              <h2 className="text-lg font-bold">Wishlist summary</h2>

              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between items-center">
                  <dt className="text-gray-500 dark:text-gray-400">Saved items</dt>
                  <dd className="font-semibold tabular-nums">{items.length}</dd>
                </div>
                {totalSavings > 0 && (
                  <div className="flex justify-between items-center">
                    <dt className="text-gray-500 dark:text-gray-400">You save</dt>
                    <dd className="font-semibold text-green-600 dark:text-green-400 tabular-nums">{formatCurrency(totalSavings)}</dd>
                  </div>
                )}
                <div className="flex justify-between items-baseline gap-2 border-t border-gray-200 dark:border-gray-800 pt-4">
                  <dt className="text-base font-semibold">Total value</dt>
                  <dd className="text-2xl font-extrabold tabular-nums">{formatCurrency(totalValue)}</dd>
                </div>
              </dl>

              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                Prices are from when you saved each item and may have changed.
              </p>

              <Link href="/account/cart" className={`${primaryButtonClass} mt-5 w-full py-3.5`}>
                Go to cart
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Trust Badges */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { icon: ShieldCheck, label: "100% Safe Payments" },
                { icon: Truck, label: "Fast Delivery" },
                { icon: RotateCcw, label: "7 Days Return" },
              ].map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-800 p-3 text-center"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-yellow-400 text-black">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400 leading-tight">{label}</span>
                </div>
              ))}
            </div>
          </aside>

        </div>
      </div>
    </div>
  );
}
