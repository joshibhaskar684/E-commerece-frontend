'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import { useDispatch, useSelector } from 'react-redux';
import {
  Package,
  Search,
  Truck,
  CheckCircle2,
  Clock,
  XCircle,
  ChevronRight,
  FileText,
  RotateCcw,
  Star,
  AlertCircle,
  ShoppingBag,
  MapPin,
  Calendar,
  X,
  Printer,
  Check
} from 'lucide-react';
import { toast } from 'react-toastify';
import { getOrderRequest, cancelOrderRequest } from '@/redux-store/Order/action';
import { getOrderStatusRank } from '@/redux-store/Order/orderUtils';
import { AddToCartRequest } from '@/redux-store/cart/action';

// Safe Price Extractor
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
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
};

const EMPTY_ORDERS = [];

// Shared styles, matching the cart and checkout pages
const inputBaseClass =
  'border border-gray-200 dark:border-gray-800 bg-background px-3 py-2.5 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500 transition-all';
const primaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-yellow-400 hover:bg-yellow-500 active:scale-[0.99] text-black font-semibold shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500/50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
const secondaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-200 dark:border-gray-800 font-medium hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
const statusBadgeClass = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold w-fit';

// Centered dialog used by the tracking, cancel, invoice and review popups
function Modal({ labelId, onClose, maxWidthClass = 'max-w-lg', children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-200 dark:border-gray-800 bg-background text-foreground p-6 shadow-2xl animate-in zoom-in-95 duration-150`}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-gray-400 hover:text-foreground hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>
        {children}
      </div>
    </div>
  );
}

// Tracking steps; a step is done once the order reaches that status in the delivery flow
const TRACKING_STEPS = [
  { status: 'CONFIRMED', title: 'Order Confirmed', desc: 'Order verified and sent to the seller' },
  { status: 'PACKED', title: 'Packed', desc: 'Your items are packed and ready to ship' },
  { status: 'SHIPPED', title: 'Shipped', desc: 'Handed over to our delivery partner' },
  { status: 'OUT_FOR_DELIVERY', title: 'Out for Delivery', desc: 'Courier partner is on the way to your address' },
  { status: 'DELIVERED', title: 'Delivered', desc: 'Package delivered' },
];

const formatHistoryDate = (order, status) => {
  const entry = (order.statusHistory || []).find((h) => h?.newStatus === status);
  return entry?.changedAt
    ? new Date(entry.changedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : null;
};

export default function OrdersPage() {
  const router = useRouter();
  const dispatch = useDispatch();

  const orders = useSelector((state) => state?.OrderReducer?.orders ?? EMPTY_ORDERS);
  const isLoading = useSelector((state) => state?.OrderReducer?.isLoading);
  const ordersError = useSelector((state) => state?.OrderReducer?.error);
  const cancellingOrderId = useSelector((state) => state?.OrderReducer?.cancellingOrderId);

  const [initialLoading, setInitialLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'
  const [timeFilter, setTimeFilter] = useState('ALL'); // 'ALL', '30_DAYS', '3_MONTHS', '2026'
  const [timeFilterNow, setTimeFilterNow] = useState(0); // captured when the time filter changes

  // Modal States
  const [trackingModalOrder, setTrackingModalOrder] = useState(null);
  const [cancelModalOrder, setCancelModalOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('Ordered by mistake');
  const [invoiceModalOrder, setInvoiceModalOrder] = useState(null);
  const [reviewModalItem, setReviewModalItem] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const isCancelling = Boolean(cancelModalOrder) && cancellingOrderId === cancelModalOrder.id;

  // Fetch Orders on mount
  useEffect(() => {
    const usertoken = Cookies.get('usertoken');
    Promise.resolve(usertoken ? dispatch(getOrderRequest({ usertoken })) : null)
      .finally(() => setInitialLoading(false));
  }, [dispatch]);

  const fetchOrders = () => {
    const usertoken = Cookies.get('usertoken');
    if (usertoken) dispatch(getOrderRequest({ usertoken }));
  };

  // Filtered orders calculation
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      // 1. Status Filter
      if (statusFilter === 'DELIVERED' && order.status !== 'DELIVERED') return false;
      if (statusFilter === 'CANCELLED' && order.status !== 'CANCELLED') return false;
      if (statusFilter === 'IN_TRANSIT' && (order.status === 'DELIVERED' || order.status === 'CANCELLED' || order.awaitingPayment)) return false;

      // 2. Search Query (Matches order number, product name, or seller)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesId = (order.orderNumber || order.id || '').toString().toLowerCase().includes(query);
        const matchesProduct = (order.items || []).some((item) =>
          (item.productName || item.name || '').toLowerCase().includes(query) ||
          (item.seller || '').toLowerCase().includes(query)
        );
        if (!matchesId && !matchesProduct) return false;
      }

      // 3. Time Filter
      if (timeFilter !== 'ALL' && order.createdAt) {
        const orderTime = new Date(order.createdAt).getTime();
        const daysDiff = (timeFilterNow - orderTime) / (1000 * 60 * 60 * 24);
        if (timeFilter === '30_DAYS' && daysDiff > 30) return false;
        if (timeFilter === '3_MONTHS' && daysDiff > 90) return false;
        if (timeFilter === '2026') {
          const orderYear = new Date(order.createdAt).getFullYear();
          if (orderYear !== 2026) return false;
        }
      }

      return true;
    });
  }, [orders, statusFilter, searchQuery, timeFilter, timeFilterNow]);

  // Handle Buy Again (Add to Cart) - the cart action shows its own success/error toast
  const handleBuyAgain = async (item) => {
    const token = Cookies.get('usertoken');
    if (!token) {
      toast.error('Please login first to add items to cart');
      return;
    }

    await dispatch(
      AddToCartRequest({
        productId: item.productId || item.id,
        quantity: 1,
        productName: item.productName || item.name,
        productImage: item.productImage || item.image || '',
        price: item.price,
        usertoken: token,
      })
    );
  };

  // Handle Order Cancellation - the reducer replaces the order with the cancelled one from the backend
  const handleConfirmCancel = async () => {
    if (!cancelModalOrder) return;
    const token = Cookies.get('usertoken');
    if (!token) {
      toast.error('Please login first');
      return;
    }

    const res = await dispatch(
      cancelOrderRequest({ orderId: cancelModalOrder.id, usertoken: token, remarks: cancelReason })
    );
    if (res?.success) {
      setCancelModalOrder(null);
    }
  };

  // Handle Review Submission
  const handleSubmitReview = (e) => {
    e.preventDefault();
    toast.success('Thank you for rating this product! Your review has been submitted.');
    setReviewModalItem(null);
    setReviewComment('');
    setReviewRating(5);
  };

  // Status badge, colored like the cart and checkout pills
  const renderStatusBadge = (order) => {
    if (order.status === 'DELIVERED') {
      return (
        <span className={`${statusBadgeClass} bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400`}>
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Delivered{order.deliveredDate ? ` on ${order.deliveredDate}` : ''}
        </span>
      );
    }
    if (order.status === 'CANCELLED') {
      return (
        <span className={`${statusBadgeClass} bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400`}>
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          Cancelled
        </span>
      );
    }
    if (order.awaitingPayment) {
      return (
        <span className={`${statusBadgeClass} bg-yellow-100 dark:bg-yellow-500/15 text-yellow-800 dark:text-yellow-300`}>
          <Clock className="w-3.5 h-3.5 shrink-0" />
          {order.paymentStatusLabel}
        </span>
      );
    }
    return (
      <span className={`${statusBadgeClass} bg-gray-100 dark:bg-gray-800 text-foreground`}>
        <Truck className="w-3.5 h-3.5 shrink-0" />
        Arriving by {order.expectedDelivery || 'soon'}
      </span>
    );
  };

  const getStatusNote = (order) => {
    if (order.status === 'DELIVERED') return 'Your item has been delivered';
    if (order.status === 'CANCELLED') return 'This order was cancelled';
    if (order.awaitingPayment) return 'Payment was not completed for this order';
    return `Order ${order.statusLabel?.toLowerCase() || 'placed'}`;
  };

  const statusTabs = [
    { id: 'ALL', label: 'All orders' },
    { id: 'IN_TRANSIT', label: 'On the way' },
    { id: 'DELIVERED', label: 'Delivered' },
    { id: 'CANCELLED', label: 'Cancelled' },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* Promo strip in the brand yellow */}
      <div className="bg-yellow-400 text-black">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-medium">
          <Package className="w-4 h-4 shrink-0" />
          <span>Track, cancel or reorder your purchases · Easy 7-day returns</span>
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
              <span className="font-medium text-foreground">Orders</span>
            </nav>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">My Orders</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {orders.length} {orders.length === 1 ? 'order' : 'orders'} placed
            </p>
          </div>

          <Link href="/products" className={`${secondaryButtonClass} px-4 py-2 text-sm self-start sm:self-auto`}>
            <ShoppingBag className="w-4 h-4" />
            Explore products
          </Link>
        </div>

        {/* Search & Filters */}
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-4 space-y-4 mb-6">
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            {/* Search Input (same pill as the navbar search) */}
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-yellow-500" />
              <input
                type="text"
                placeholder="Search by product name or order ID..."
                aria-label="Search orders"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`${inputBaseClass} w-full rounded-full pl-10 pr-10`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-gray-400 hover:text-foreground hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Time Filter */}
            <div className="relative shrink-0">
              <Calendar className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 dark:text-gray-400" />
              <select
                value={timeFilter}
                aria-label="Filter orders by time"
                onChange={(e) => {
                  setTimeFilter(e.target.value);
                  setTimeFilterNow(Date.now());
                }}
                className={`${inputBaseClass} w-full md:w-auto rounded-full pl-10 pr-8 font-medium cursor-pointer`}
              >
                <option value="ALL">All time</option>
                <option value="30_DAYS">Last 30 days</option>
                <option value="3_MONTHS">Past 3 months</option>
                <option value="2026">2026</option>
              </select>
            </div>
          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none" role="tablist" aria-label="Order status">
            {statusTabs.map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-yellow-400 text-black shadow-sm'
                      : 'border border-gray-200 dark:border-gray-800 bg-background hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ================= ORDER CARDS LIST ================= */}
        {initialLoading || (isLoading && orders.length === 0) ? (
          <div className="space-y-4 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="rounded-xl border border-gray-200 dark:border-gray-800 p-5 space-y-4">
                <div className="h-5 w-1/3 rounded-md bg-foreground/10"></div>
                <div className="flex gap-4">
                  <div className="h-20 w-20 rounded-lg bg-foreground/10"></div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/3 rounded-md bg-foreground/10"></div>
                    <div className="h-4 w-1/4 rounded-md bg-foreground/10"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : ordersError && orders.length === 0 ? (

          /* Error State */
          <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 dark:border-gray-800 px-4 py-14 text-center">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/30 ring-8 ring-red-50/50 dark:ring-red-950/10">
              <AlertCircle className="w-10 h-10 text-red-500" strokeWidth={1.5} />
            </div>
            <h3 className="text-xl font-bold">Couldn&apos;t load your orders</h3>
            <p className="mt-2 mb-6 max-w-sm text-sm text-gray-500 dark:text-gray-400">{ordersError}</p>
            <button onClick={fetchOrders} className={`${primaryButtonClass} px-6 py-2.5 text-sm`}>
              Try again
            </button>
          </div>

        ) : filteredOrders.length === 0 ? (

          /* Empty State (same look as the empty cart) */
          <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 dark:border-gray-800 px-4 py-14 text-center">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-gray-50 dark:bg-gray-800/30 ring-8 ring-gray-50/50 dark:ring-gray-800/10">
              <Package className="w-10 h-10 text-gray-300 dark:text-gray-600" strokeWidth={1.5} />
            </div>
            <h3 className="text-xl font-bold">No orders found</h3>
            <p className="mt-2 mb-6 max-w-sm text-sm text-gray-500 dark:text-gray-400">
              {searchQuery
                ? `No results matching "${searchQuery}". Try another keyword.`
                : "You don't have any orders under this category yet."}
            </p>
            {searchQuery ? (
              <button onClick={() => setSearchQuery('')} className={`${secondaryButtonClass} px-6 py-2.5 text-sm`}>
                Clear search
              </button>
            ) : (
              <Link href="/products" className={`${primaryButtonClass} px-6 py-2.5 text-sm`}>
                Start shopping
              </Link>
            )}
          </div>

        ) : (

          /* Order Cards */
          <div className="space-y-5">
            {filteredOrders.map((order) => {
              const orderId = order.orderNumber || order.id;
              const orderDate = order.createdAt
                ? new Date(order.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : '—';

              const totalAmount = order.summary?.totalAmount ?? 0;
              const recipientName = order.shippingAddress?.fullName || '—';
              const isDelivered = order.status === 'DELIVERED';
              const isCancelled = order.status === 'CANCELLED';

              return (
                <article
                  key={order.id || order.orderNumber}
                  className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800 bg-background hover:shadow-md transition-shadow duration-200"
                >

                  {/* Top Bar (Order Metadata) */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 px-4 sm:px-5 py-3 text-xs">
                    <dl className="flex flex-wrap items-center gap-x-6 gap-y-2">
                      <div>
                        <dt className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">Order placed</dt>
                        <dd className="font-semibold">{orderDate}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">Total</dt>
                        <dd className="font-bold tabular-nums">{formatCurrency(totalAmount)}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">Ship to</dt>
                        <dd className="font-semibold">{recipientName}</dd>
                      </div>
                    </dl>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold tracking-wide">#{orderId}</span>
                      <button
                        onClick={() => setInvoiceModalOrder(order)}
                        className={`${secondaryButtonClass} bg-background px-3 py-1.5 text-xs`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Invoice
                      </button>
                      <Link
                        href={`/account/orders/${order.id}`}
                        className={`${secondaryButtonClass} bg-background px-3 py-1.5 text-xs`}
                      >
                        Details
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Order Status */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 sm:px-5 pt-4">
                    {renderStatusBadge(order)}
                    <span className="text-xs text-gray-500 dark:text-gray-400">{getStatusNote(order)}</span>
                  </div>

                  {/* Body: Items List */}
                  <div className="divide-y divide-gray-200 dark:divide-gray-800 px-4 sm:px-5">
                    {(order.items || []).map((item, itIdx) => {
                      const itemPrice = item.price;
                      const qty = item.quantity || 1;
                      const lineTotal = item.lineTotal || itemPrice * qty;
                      const imageSrc = item.productImage || item.image || '/placeholder-image.jpg';

                      return (
                        <div
                          key={item.id || itIdx}
                          className="group flex flex-col sm:flex-row sm:items-center gap-4 py-4"
                        >
                          {/* Item Thumbnail & Details */}
                          <div className="flex items-center gap-4 flex-1 min-w-0">
                            <Link
                              href={`/products/${item.productId || ''}`}
                              className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-lg bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-2 overflow-hidden"
                            >
                              <img
                                src={imageSrc}
                                alt={item.productName || 'Product'}
                                className="max-h-full max-w-full object-contain mix-blend-multiply dark:mix-blend-normal group-hover:scale-105 transition-transform duration-300"
                              />
                            </Link>

                            <div className="min-w-0 flex-1">
                              {item.seller && (
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                                  Seller: {item.seller}
                                </p>
                              )}
                              <Link
                                href={`/products/${item.productId || ''}`}
                                className="text-sm sm:text-base font-semibold leading-snug line-clamp-2 hover:underline underline-offset-2"
                              >
                                {item.productName}
                              </Link>
                              <p className="mt-1 text-sm">
                                <span className="font-bold tabular-nums">{formatCurrency(lineTotal)}</span>
                                {qty > 1 && (
                                  <span className="ml-1 text-xs text-gray-500 dark:text-gray-400">
                                    ({formatCurrency(itemPrice)} × {qty})
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Item Actions */}
                          <div className="flex flex-wrap sm:flex-col gap-2 sm:w-40 shrink-0">
                            <button
                              onClick={() => handleBuyAgain(item)}
                              className={`${secondaryButtonClass} flex-1 sm:flex-none px-3 py-2 text-xs`}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Buy again
                            </button>

                            {isDelivered && (
                              <button
                                onClick={() => setReviewModalItem(item)}
                                className={`${secondaryButtonClass} flex-1 sm:flex-none px-3 py-2 text-xs`}
                              >
                                <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-500" />
                                Rate &amp; review
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Card Footer: Delivery Address, Payment & Order Actions */}
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-t border-gray-200 dark:border-gray-800 px-4 sm:px-5 py-3 text-xs text-gray-500 dark:text-gray-400">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-1 min-w-0">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          Delivering to{' '}
                          <span className="font-medium text-foreground">
                            {[order.shippingAddress?.street, order.shippingAddress?.city].filter(Boolean).join(', ') || '—'}
                          </span>
                        </span>
                      </span>
                      <span>
                        {order.paymentMethodLabel} · <span className="font-medium text-foreground">{order.paymentStatusLabel}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      {!isCancelled && !order.awaitingPayment && (
                        <button
                          onClick={() => setTrackingModalOrder(order)}
                          className={`${primaryButtonClass} px-4 py-2 text-xs`}
                        >
                          <Truck className="w-3.5 h-3.5" />
                          Track package
                        </button>
                      )}
                      {order.canCancel && (
                        <button
                          onClick={() => setCancelModalOrder(order)}
                          className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancel order
                        </button>
                      )}
                    </div>
                  </div>

                </article>
              );
            })}
          </div>

        )}

      </div>

      {/* ================= MODAL: TRACK PACKAGE ================= */}
      {trackingModalOrder && (
        <Modal labelId="tracking-title" onClose={() => setTrackingModalOrder(null)}>
          <h2 id="tracking-title" className="flex items-center gap-2 text-lg font-bold">
            <Truck className="w-5 h-5" />
            Tracking information
          </h2>
          <p className="mt-0.5 mb-6 text-xs text-gray-500 dark:text-gray-400">
            Order #{trackingModalOrder.orderNumber || trackingModalOrder.id}
          </p>

          {/* Tracking Progress Timeline */}
          <ol className="relative space-y-6 pl-8 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-200 dark:before:bg-gray-800">
            {TRACKING_STEPS.map((step, idx) => {
              const currentRank = getOrderStatusRank(trackingModalOrder.status);
              const stepRank = getOrderStatusRank(step.status);
              const done = currentRank >= stepRank;
              const isNext = !done && (idx === 0 || currentRank >= getOrderStatusRank(TRACKING_STEPS[idx - 1].status));
              const reachedAt = formatHistoryDate(trackingModalOrder, step.status);

              return (
                <li key={step.status} className="relative">
                  <span
                    className={`absolute -left-8 top-0 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                      done
                        ? 'bg-foreground text-background'
                        : isNext
                        ? 'bg-yellow-400 text-black'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : isNext ? <span className="h-2 w-2 rounded-full bg-black animate-pulse" /> : idx + 1}
                  </span>
                  <h4 className={`text-sm font-semibold ${done || isNext ? '' : 'text-gray-400 dark:text-gray-500'}`}>
                    {step.title}
                  </h4>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {done && reachedAt
                      ? `${step.desc} · ${reachedAt}`
                      : done
                      ? step.desc
                      : step.status === 'DELIVERED'
                      ? `Expected by ${trackingModalOrder.expectedDelivery || 'soon'}`
                      : 'Pending'}
                  </p>
                </li>
              );
            })}
          </ol>

          <div className="mt-6 flex justify-end border-t border-gray-200 dark:border-gray-800 pt-4">
            <button onClick={() => setTrackingModalOrder(null)} className={`${secondaryButtonClass} px-5 py-2 text-sm`}>
              Close
            </button>
          </div>
        </Modal>
      )}

      {/* ================= MODAL: CANCEL ORDER ================= */}
      {cancelModalOrder && (
        <Modal labelId="cancel-title" onClose={() => setCancelModalOrder(null)} maxWidthClass="max-w-md">
          <h2 id="cancel-title" className="flex items-center gap-2 text-lg font-bold text-red-600">
            <AlertCircle className="w-5 h-5" />
            Cancel this order?
          </h2>

          <p className="mt-2 mb-5 text-sm text-gray-600 dark:text-gray-400">
            Order <span className="font-mono font-semibold text-foreground">#{cancelModalOrder.orderNumber || cancelModalOrder.id}</span> will be cancelled.
            {cancelModalOrder.isPaid ? ' This order was paid online; our team will process the refund to your original payment method.' : ''}
          </p>

          <label htmlFor="cancel-reason" className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
            Reason for cancellation
          </label>
          <select
            id="cancel-reason"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            className={`${inputBaseClass} w-full rounded-lg cursor-pointer`}
          >
            <option value="Ordered by mistake">Ordered by mistake</option>
            <option value="Found cheaper alternative elsewhere">Found cheaper alternative elsewhere</option>
            <option value="Delivery time is too long">Delivery time is too long</option>
            <option value="Need to change shipping address">Need to change shipping address</option>
            <option value="Other reason">Other reason</option>
          </select>

          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => setCancelModalOrder(null)}
              className={`${secondaryButtonClass} flex-1 px-4 py-2.5 text-sm`}
            >
              Keep order
            </button>
            <button
              type="button"
              disabled={isCancelling}
              onClick={handleConfirmCancel}
              className="flex-1 inline-flex items-center justify-center rounded-full bg-red-600 hover:bg-red-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isCancelling ? 'Cancelling...' : 'Confirm cancellation'}
            </button>
          </div>
        </Modal>
      )}

      {/* ================= MODAL: INVOICE ================= */}
      {invoiceModalOrder && (
        <Modal labelId="invoice-title" onClose={() => setInvoiceModalOrder(null)} maxWidthClass="max-w-2xl">
          {/* Invoice Header */}
          <div className="flex items-start justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5 pr-8">
            <div>
              <h2 id="invoice-title" className="text-xl font-extrabold tracking-tight">TAX INVOICE</h2>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Quick E-Commerce Retail Pvt. Ltd.</p>
              <p className="text-[11px] text-gray-400">GSTIN: 07AAACQ9821L1ZV</p>
            </div>
            <div className="text-right">
              <span className="font-mono text-xs font-bold">#{invoiceModalOrder.orderNumber || invoiceModalOrder.id}</span>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                Date: {invoiceModalOrder.createdAt ? new Date(invoiceModalOrder.createdAt).toLocaleDateString('en-IN') : '—'}
              </p>
            </div>
          </div>

          {/* Ship To & Payment */}
          <div className="grid grid-cols-2 gap-4 border-b border-gray-200 dark:border-gray-800 py-4 text-xs">
            <div>
              <span className="mb-1 block font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Delivered to</span>
              <p className="font-semibold">{invoiceModalOrder.shippingAddress?.fullName}</p>
              <p className="text-gray-500 dark:text-gray-400">{invoiceModalOrder.shippingAddress?.street}</p>
              <p className="text-gray-500 dark:text-gray-400">
                {invoiceModalOrder.shippingAddress?.city}, {invoiceModalOrder.shippingAddress?.state} - {invoiceModalOrder.shippingAddress?.pincode}
              </p>
              <p className="text-gray-500 dark:text-gray-400">Phone: {invoiceModalOrder.shippingAddress?.mobile}</p>
            </div>
            <div className="text-right">
              <span className="mb-1 block font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Payment</span>
              <p className="font-semibold">{invoiceModalOrder.paymentMethodLabel}</p>
              <p className={`mt-1 font-semibold ${invoiceModalOrder.isPaid ? 'text-green-600 dark:text-green-400' : 'text-yellow-700 dark:text-yellow-300'}`}>
                {invoiceModalOrder.paymentStatusLabel}
              </p>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="py-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-800 text-gray-500 dark:text-gray-400">
                  <th className="pb-2 font-semibold">Item</th>
                  <th className="pb-2 text-center font-semibold">Qty</th>
                  <th className="pb-2 text-right font-semibold">Price</th>
                  <th className="pb-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                {(invoiceModalOrder.items || []).map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 font-medium">{it.productName}</td>
                    <td className="py-2.5 text-center">{it.quantity || 1}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatCurrency(it.price)}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">{formatCurrency(it.lineTotal || it.price * (it.quantity || 1))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Invoice Totals (same rows as the cart summary) */}
          <dl className="space-y-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-4 text-xs">
            <div className="flex justify-between">
              <dt className="text-gray-500 dark:text-gray-400">Subtotal</dt>
              <dd className="tabular-nums">{formatCurrency(invoiceModalOrder.summary?.subTotal)}</dd>
            </div>
            {invoiceModalOrder.summary?.discount > 0 && (
              <div className="flex justify-between">
                <dt className="text-gray-500 dark:text-gray-400">Discount</dt>
                <dd className="text-green-600 dark:text-green-400 tabular-nums">-{formatCurrency(invoiceModalOrder.summary.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-gray-500 dark:text-gray-400">Shipping</dt>
              <dd className={invoiceModalOrder.summary?.deliveryFee > 0 ? 'tabular-nums' : 'font-semibold text-green-600 dark:text-green-400'}>
                {invoiceModalOrder.summary?.deliveryFee > 0 ? formatCurrency(invoiceModalOrder.summary.deliveryFee) : 'FREE'}
              </dd>
            </div>
            {invoiceModalOrder.summary?.tax > 0 && (
              <div className="flex justify-between">
                <dt className="text-gray-500 dark:text-gray-400">Tax (GST)</dt>
                <dd className="tabular-nums">{formatCurrency(invoiceModalOrder.summary.tax)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-gray-200 dark:border-gray-800 pt-3">
              <dt className="text-sm font-semibold">Grand total</dt>
              <dd className="text-lg font-extrabold tabular-nums">{formatCurrency(invoiceModalOrder.summary?.totalAmount)}</dd>
            </div>
          </dl>

          {/* Footer Buttons */}
          <div className="mt-6 flex justify-end gap-3 border-t border-gray-200 dark:border-gray-800 pt-4">
            <button onClick={() => setInvoiceModalOrder(null)} className={`${secondaryButtonClass} px-5 py-2 text-sm`}>
              Close
            </button>
            <button onClick={() => window.print()} className={`${primaryButtonClass} px-5 py-2 text-sm`}>
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </button>
          </div>
        </Modal>
      )}

      {/* ================= MODAL: RATE & REVIEW ================= */}
      {reviewModalItem && (
        <Modal labelId="review-title" onClose={() => setReviewModalItem(null)} maxWidthClass="max-w-md">
          <h2 id="review-title" className="text-lg font-bold">Rate &amp; review</h2>
          <p className="mt-0.5 mb-5 truncate pr-8 text-xs text-gray-500 dark:text-gray-400">
            {reviewModalItem.productName}
          </p>

          <form onSubmit={handleSubmitReview} className="space-y-4">
            {/* Star Rating */}
            <div>
              <span className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">Overall rating</span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setReviewRating(s)}
                    className="p-1 hover:scale-110 transition-transform cursor-pointer"
                    aria-label={`${s} star${s > 1 ? 's' : ''}`}
                  >
                    <Star className={`w-7 h-7 ${s <= reviewRating ? 'fill-yellow-400 text-yellow-500' : 'text-gray-300 dark:text-gray-600'}`} />
                  </button>
                ))}
              </div>
            </div>

            {/* Review Comment */}
            <div>
              <label htmlFor="review-comment" className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                Your feedback (optional)
              </label>
              <textarea
                id="review-comment"
                rows={4}
                placeholder="Share details of your experience with this item..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                className={`${inputBaseClass} w-full rounded-lg`}
              />
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setReviewModalItem(null)}
                className={`${secondaryButtonClass} flex-1 px-4 py-2.5 text-sm`}
              >
                Cancel
              </button>
              <button type="submit" className={`${primaryButtonClass} flex-1 px-4 py-2.5 text-sm`}>
                Submit review
              </button>
            </div>
          </form>
        </Modal>
      )}

    </div>
  );
}
