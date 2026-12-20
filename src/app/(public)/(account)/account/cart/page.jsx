'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import {
  Minus,
  Plus,
  Trash2,
  ShieldCheck,
  Truck,
  RotateCcw,
  ArrowRight,
  Lock,
  ChevronRight
} from 'lucide-react';
import { toast } from 'react-toastify';
import NoItemFound from '@/components/Cart/NoItemFound';
import { CartSkeltonLoader } from '@/components/Cart/CartSkeltonLoader';
import { 
  GetCartRequest, 
  UpdateCartItemRequest, 
  RemoveCartItemRequest, 
  ClearCartRequest 
} from '@/redux-store/cart/action';

// Helper function to safely extract numbers from price
const getSafePrice = (priceVal) => {
  if (priceVal === undefined || priceVal === null) return 0;
  if (typeof priceVal === 'number') return priceVal;
  const numericString = priceVal.toString().replace(/[^0-9.]/g, '');
  return parseFloat(numericString) || 0;
};

// Formatter for Indian Rupees
const formatCurrency = (amount) => {
  const safeAmount = getSafePrice(amount);
  return `₹${safeAmount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

// Robust extractor for cart items array from any response shape
const extractItems = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.items)) return data.items;
  if (data.data && Array.isArray(data.data.items)) return data.data.items;
  if (Array.isArray(data.data)) return data.data;
  if (data.cart && Array.isArray(data.cart.items)) return data.cart.items;
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return extractItems(parsed);
    } catch {
      return [];
    }
  }
  return [];
};

// Robust extractor for summary object
const extractSummary = (data) => {
  if (!data) return null;
  if (data.summary) return data.summary;
  if (data.data?.summary) return data.data.summary;
  if (data.cart?.summary) return data.cart.summary;
  return null;
};

export default function CartPage() {
  const router = useRouter();
  const dispatch = useDispatch();

  const reduxCartData = useSelector((state) => state?.CartReducer?.cartdata);
  const isGlobalLoading = useSelector((state) => state?.CartReducer?.isLoading);

  const [localCartData, setLocalCartData] = useState(null);
  const [productStocks, setProductStocks] = useState({});
  const [initialLoading, setInitialLoading] = useState(true);
  const [updatingItems, setUpdatingItems] = useState({});
  const [syncingItems, setSyncingItems] = useState({});
  const [isClearing, setIsClearing] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  // Debouncing refs to batch multiple clicks into a single backend request
  const debounceTimers = useRef({});
  const pendingQuantities = useRef({});
  const confirmedCarts = useRef(null);

  // Cleanup debounce timers on unmount
  useEffect(() => {
    return () => {
      for (const timerId of Object.values(debounceTimers.current)) {
        clearTimeout(timerId);
      }
    };
  }, []);

  // Initial fetch of user's cart
  useEffect(() => {
    const usertoken = Cookies.get('usertoken');
    if (usertoken) {
      dispatch(GetCartRequest({ usertoken }))
        .then((res) => {
          if (res?.data) {
            setLocalCartData(res.data);
            confirmedCarts.current = res.data;
          }
        })
        .finally(() => {
          setInitialLoading(false);
        });
    } else {
      setInitialLoading(false);
    }
  }, [dispatch]);

  // Sync redux state into local state whenever redux state updates
  useEffect(() => {
    if (reduxCartData) {
      setLocalCartData(reduxCartData);
      confirmedCarts.current = reduxCartData;
    }
  }, [reduxCartData]);

  const activeCart = localCartData || reduxCartData;
  const items = extractItems(activeCart);
  const summary = extractSummary(activeCart);

  // Fetch available stock for items in cart so the UI can enforce stock limits
  useEffect(() => {
    const fetchStocks = async () => {
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
      for (const item of items) {
        const pId = item?.productId || item?.id || item?._id;
        if (pId && productStocks[pId] === undefined) {
          try {
            const res = await axios.get(`${backendUrl}/products/${pId}`);
            if (res.data?.quantity !== undefined) {
              setProductStocks((prev) => ({ ...prev, [pId]: res.data.quantity }));
            }
          } catch (e) {
            console.error('Could not fetch stock for product', pId, e);
          }
        }
      }
    };

    if (items && items.length > 0) {
      fetchStocks();
    }
  }, [items]);

  // Calculations for summary with fallback to items
  const calculatedSubtotal = items.reduce((acc, item) => {
    const price = getSafePrice(item?.price ?? item?.priceAtAddTime);
    const qty = item?.quantity || 1;
    return acc + price * qty;
  }, 0);

  const subTotal = summary?.subTotal !== undefined ? summary.subTotal : calculatedSubtotal;
  const discount = summary?.discount || 0;
  const deliveryFee = summary?.deliveryFee || 0;
  const tax = summary?.tax !== undefined ? summary.tax : 0;
  const totalAmount = summary?.totalAmount !== undefined 
    ? summary.totalAmount 
    : subTotal - discount + deliveryFee + tax;

  const totalItemCount = items.reduce((acc, item) => acc + (item?.quantity || 1), 0);

  // 1. Update item quantity (+ / -) with instant UI feedback and debounced backend call
  const handleQuantity = (productId, currentQuantity, changeType) => {
    const usertoken = Cookies.get('usertoken');
    if (!usertoken) {
      toast.error('Please login first to update cart');
      return;
    }

    const maxStock = productStocks[productId];

    // Read the current effective quantity (including any pending unsaved clicks)
    const currentEffective = pendingQuantities.current[productId] !== undefined
      ? pendingQuantities.current[productId]
      : currentQuantity;

    // Prevent increment if known stock limit is reached
    if (changeType === 'inc' && maxStock !== undefined && currentEffective >= maxStock) {
      toast.warn(`Cannot add more. Only ${maxStock} items available in stock.`);
      return;
    }

    let nextQuantity = changeType === 'inc' ? currentEffective + 1 : currentEffective - 1;

    if (maxStock !== undefined && nextQuantity > maxStock) {
      nextQuantity = maxStock;
    }

    if (nextQuantity < 1) {
      // Clear pending timer for this item
      if (debounceTimers.current[productId]) {
        clearTimeout(debounceTimers.current[productId]);
        delete debounceTimers.current[productId];
      }
      delete pendingQuantities.current[productId];
      setSyncingItems((prev) => ({ ...prev, [productId]: false }));
      handleRemove(productId);
      return;
    }

    // Capture initial confirmed cart state before debounce chain
    if (!confirmedCarts.current) {
      confirmedCarts.current = localCartData || reduxCartData;
    }

    // Store the desired quantity target
    pendingQuantities.current[productId] = nextQuantity;

    // Immediately show change in the UI (Zero lag experience)
    setLocalCartData((prev) => {
      if (!prev) return prev;
      const currentItems = extractItems(prev);
      const updatedItems = currentItems.map((i) => {
        const pId = i.productId || i.id || i._id;
        return pId === productId ? { ...i, quantity: nextQuantity } : i;
      });
      return {
        ...prev,
        items: updatedItems,
      };
    });

    // Mark item as saving/syncing
    setSyncingItems((prev) => ({ ...prev, [productId]: true }));

    // Reset debounce timer: send only ONE request after user pauses clicking (600ms)
    if (debounceTimers.current[productId]) {
      clearTimeout(debounceTimers.current[productId]);
    }

    debounceTimers.current[productId] = setTimeout(async () => {
      const finalQuantity = pendingQuantities.current[productId];
      delete debounceTimers.current[productId];
      delete pendingQuantities.current[productId];

      try {
        const res = await dispatch(
          UpdateCartItemRequest({
            productId,
            quantity: finalQuantity,
            usertoken,
          })
        );

        if (res?.success && res?.data) {
          setLocalCartData(res.data);
          confirmedCarts.current = res.data;
        } else {
          // Revert optimistic update immediately on failure
          if (confirmedCarts.current) {
            setLocalCartData(confirmedCarts.current);
          }
          if (res?.error && res.error.toLowerCase().includes('stock')) {
            setProductStocks((prev) => ({ ...prev, [productId]: currentQuantity }));
          }
          const refreshRes = await dispatch(GetCartRequest({ usertoken }));
          if (refreshRes?.data) {
            setLocalCartData(refreshRes.data);
            confirmedCarts.current = refreshRes.data;
          }
        }
      } catch (err) {
        if (confirmedCarts.current) {
          setLocalCartData(confirmedCarts.current);
        }
        const refreshRes = await dispatch(GetCartRequest({ usertoken }));
        if (refreshRes?.data) {
          setLocalCartData(refreshRes.data);
          confirmedCarts.current = refreshRes.data;
        }
      } finally {
        setSyncingItems((prev) => ({ ...prev, [productId]: false }));
        if (Object.keys(debounceTimers.current).length === 0) {
          confirmedCarts.current = null;
        }
      }
    }, 600);
  };

  // 2. Remove single item from cart
  const handleRemove = async (productId) => {
    const usertoken = Cookies.get('usertoken');
    if (!usertoken) {
      toast.error('Please login first to modify cart');
      return;
    }

    // Cancel any pending debounce timer for this item
    if (debounceTimers.current[productId]) {
      clearTimeout(debounceTimers.current[productId]);
      delete debounceTimers.current[productId];
    }
    delete pendingQuantities.current[productId];
    setSyncingItems((prev) => ({ ...prev, [productId]: false }));

    const previousCart = localCartData || reduxCartData;

    // Optimistic remove
    setLocalCartData((prev) => {
      if (!prev) return prev;
      const currentItems = extractItems(prev);
      const updatedItems = currentItems.filter((i) => {
        const pId = i.productId || i.id || i._id;
        return pId !== productId;
      });
      return {
        ...prev,
        items: updatedItems,
      };
    });

    setUpdatingItems((prev) => ({ ...prev, [productId]: true }));
    try {
      const res = await dispatch(
        RemoveCartItemRequest({
          productId,
          usertoken,
        })
      );
      if (res?.data) {
        setLocalCartData(res.data);
        confirmedCarts.current = res.data;
      } else {
        setLocalCartData(previousCart);
      }
    } catch (err) {
      setLocalCartData(previousCart);
    } finally {
      setUpdatingItems((prev) => ({ ...prev, [productId]: false }));
    }
  };

  // 3. Clear entire cart
  const handleClearCart = async () => {
    const usertoken = Cookies.get('usertoken');
    if (!usertoken) return;

    if (!window.confirm('Are you sure you want to clear your cart?')) return;

    // Cancel all pending timers
    for (const timerId of Object.values(debounceTimers.current)) {
      clearTimeout(timerId);
    }
    debounceTimers.current = {};
    pendingQuantities.current = {};
    setSyncingItems({});

    setIsClearing(true);
    try {
      const res = await dispatch(ClearCartRequest({ usertoken }));
      if (res?.data) {
        setLocalCartData(res.data);
        confirmedCarts.current = res.data;
      } else {
        setLocalCartData({ items: [], summary: { subTotal: 0, discount: 0, deliveryFee: 0, tax: 0, totalAmount: 0 } });
      }
    } finally {
      setIsClearing(false);
    }
  };

  // 4. Flush any pending debounce before checkout
  const flushPendingUpdates = async () => {
    const usertoken = Cookies.get('usertoken');
    const promises = [];
    for (const [productId, timerId] of Object.entries(debounceTimers.current)) {
      clearTimeout(timerId);
      const qty = pendingQuantities.current[productId];
      if (qty && usertoken) {
        promises.push(
          dispatch(UpdateCartItemRequest({ productId, quantity: qty, usertoken }))
        );
      }
    }
    debounceTimers.current = {};
    pendingQuantities.current = {};
    setSyncingItems({});
    if (promises.length > 0) {
      await Promise.all(promises);
    }
  };

  // 5. Handle checkout
  const handleCheckOut = async () => {
    const usertoken = Cookies.get('usertoken');
    if (!usertoken) {
      toast.error('Please log in first to proceed to checkout');
      return;
    }
    if (items.length === 0) {
      toast.warn('Your cart is empty');
      return;
    }

    setIsCheckingOut(true);
    await flushPendingUpdates();
    toast.info('Proceeding to checkout...');
    setTimeout(() => {
      setIsCheckingOut(false);
      router.push('/account/checkout');
    }, 400);
  };

  // Loading skeleton state
  if (initialLoading) {
    return <CartSkeltonLoader />;
  }

  // Empty cart state
  if (!items || items.length === 0) {
    return (
      <div className="bg-background text-foreground">
        <NoItemFound />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* Promo strip in the brand yellow */}
      <div className="bg-yellow-400 text-black">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-medium">
          <Truck className="w-4 h-4 shrink-0" />
          <span>Free delivery on every order · Easy 7-day returns</span>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">

        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <nav className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-1.5">
              <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
              <ChevronRight className="w-3 h-3" />
              <span className="font-medium text-foreground">Cart</span>
            </nav>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Your Cart</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} ready for checkout
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/products"
              className="rounded-full border border-gray-200 dark:border-gray-800 px-4 py-2 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
            >
              Continue shopping
            </Link>
            <button
              onClick={handleClearCart}
              disabled={isClearing || isGlobalLoading}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              {isClearing ? 'Clearing...' : 'Clear cart'}
            </button>
          </div>
        </div>

        {/* Layout: Items column + Order Summary column */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* Cart Items */}
          <section className="lg:col-span-8 flex flex-col gap-4" aria-label="Cart items">
            {items.map((item, index) => {
              const productId = item?.productId || item?.id || item?._id || `cart-item-${index}`;
              const itemQuantity = item?.quantity || 1;
              const unitPrice = getSafePrice(item?.price ?? item?.priceAtAddTime);
              const itemTotal = unitPrice * itemQuantity;
              const isRemoving = !!updatingItems[productId];
              const isSyncing = !!syncingItems[productId];
              const imageSrc = item?.productImage || item?.imageSrc || item?.images?.[0] || '/placeholder-image.jpg';
              const productName = item?.productName || item?.name || 'Quick Product';
              const productHref = item?.productId ? `/products/${item.productId}` : '#';
              const maxStock = productStocks[productId];
              const isMaxStockReached = maxStock !== undefined && itemQuantity >= maxStock;

              return (
                <article
                  key={productId}
                  className={`group flex gap-4 sm:gap-5 p-3 sm:p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-background hover:shadow-md transition-all duration-200 ${
                    isRemoving ? 'opacity-50' : ''
                  }`}
                >
                  {/* Product Image */}
                  <Link
                    href={productHref}
                    className="w-24 h-24 sm:w-32 sm:h-32 shrink-0 rounded-lg bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-2 overflow-hidden"
                  >
                    <img
                      src={imageSrc}
                      alt={productName}
                      className="max-h-full max-w-full object-contain mix-blend-multiply dark:mix-blend-normal group-hover:scale-105 transition-transform duration-300"
                    />
                  </Link>

                  {/* Product Details */}
                  <div className="flex-1 min-w-0 flex flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={productHref}
                          className="text-sm sm:text-base font-semibold leading-snug line-clamp-2 hover:underline underline-offset-2"
                        >
                          {productName}
                        </Link>

                        <p className="mt-1 text-sm font-bold">
                          {formatCurrency(unitPrice)}
                          <span className="ml-1 text-xs font-normal text-gray-500 dark:text-gray-400">each</span>
                        </p>

                        {/* Stock status indicator */}
                        {maxStock !== undefined && (
                          isMaxStockReached ? (
                            <span className="mt-1.5 inline-flex items-center rounded-full bg-yellow-100 dark:bg-yellow-500/15 px-2 py-0.5 text-[11px] font-semibold text-yellow-800 dark:text-yellow-300">
                              Only {maxStock} in stock
                            </span>
                          ) : (
                            <p className="mt-1 text-xs text-green-600 dark:text-green-400">In stock</p>
                          )
                        )}
                      </div>

                      {/* Remove Button */}
                      <button
                        onClick={() => handleRemove(productId)}
                        disabled={isRemoving}
                        className="shrink-0 p-2 rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50 cursor-pointer"
                        title="Remove item"
                        aria-label={`Remove ${productName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Bottom Row: Quantity Pill & Line Total */}
                    <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center rounded-full border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 shadow-sm">
                          <button
                            onClick={() => handleQuantity(productId, itemQuantity, 'dec')}
                            disabled={isRemoving}
                            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors disabled:opacity-40 cursor-pointer"
                            aria-label={itemQuantity === 1 ? 'Remove item' : 'Decrease quantity'}
                          >
                            {itemQuantity === 1 ? <Trash2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                          </button>

                          <span className="w-8 text-center text-sm font-semibold tabular-nums select-none" aria-live="polite">
                            {itemQuantity}
                          </span>

                          <button
                            onClick={() => handleQuantity(productId, itemQuantity, 'inc')}
                            disabled={isRemoving || isMaxStockReached}
                            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            title={isMaxStockReached ? `Maximum available stock (${maxStock}) reached` : 'Increase quantity'}
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Subtle saving indicator */}
                        {isSyncing && (
                          <span className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 animate-pulse" />
                            Saving...
                          </span>
                        )}
                      </div>

                      <p className="text-base sm:text-lg font-bold tabular-nums">
                        {formatCurrency(itemTotal)}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Order Summary Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-36 space-y-4">
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-5 sm:p-6">
              <h2 className="text-lg font-bold">Order summary</h2>

              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between items-center">
                  <dt className="text-gray-500 dark:text-gray-400">Price ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})</dt>
                  <dd className="font-semibold tabular-nums">{formatCurrency(subTotal)}</dd>
                </div>

                <div className="flex justify-between items-center">
                  <dt className="text-gray-500 dark:text-gray-400">Discount</dt>
                  {discount > 0 ? (
                    <dd className="font-semibold text-green-600 dark:text-green-400 tabular-nums">-{formatCurrency(discount)}</dd>
                  ) : (
                    <dd className="text-gray-400 tabular-nums">₹0.00</dd>
                  )}
                </div>

                <div className="flex justify-between items-center">
                  <dt className="text-gray-500 dark:text-gray-400">Delivery</dt>
                  {deliveryFee > 0 ? (
                    <dd className="font-semibold tabular-nums">{formatCurrency(deliveryFee)}</dd>
                  ) : (
                    <dd className="font-semibold text-green-600 dark:text-green-400">FREE</dd>
                  )}
                </div>

                {tax > 0 && (
                  <div className="flex justify-between items-center">
                    <dt className="text-gray-500 dark:text-gray-400">Taxes & GST</dt>
                    <dd className="font-semibold tabular-nums">{formatCurrency(tax)}</dd>
                  </div>
                )}

                <div className="flex justify-between items-baseline gap-2 border-t border-gray-200 dark:border-gray-800 pt-4">
                  <dt className="text-base font-semibold">Total</dt>
                  <dd className="text-2xl font-extrabold tabular-nums">{formatCurrency(totalAmount)}</dd>
                </div>
              </dl>

              {/* Savings message */}
              {discount > 0 && (
                <p className="mt-3 rounded-lg bg-green-50 dark:bg-green-950/30 p-2.5 text-center text-xs font-semibold text-green-700 dark:text-green-400">
                  You will save {formatCurrency(discount)} on this order!
                </p>
              )}

              {/* Checkout Button */}
              <button
                onClick={handleCheckOut}
                disabled={isCheckingOut || totalAmount <= 0}
                className="mt-5 w-full rounded-full bg-yellow-400 hover:bg-yellow-500 active:scale-[0.99] text-black font-semibold py-3.5 flex items-center justify-center gap-2 shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500/50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isCheckingOut ? (
                  <>
                    <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Processing...
                  </>
                ) : (
                  <>
                    Proceed to checkout
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <p className="mt-3 flex items-center justify-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                <Lock className="w-3 h-3" />
                Secure checkout
              </p>
            </div>

            {/* Trust Badges */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { icon: ShieldCheck, label: '100% Safe Payments' },
                { icon: Truck, label: 'Fast Delivery' },
                { icon: RotateCcw, label: '7 Days Return' },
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
