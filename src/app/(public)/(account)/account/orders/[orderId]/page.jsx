'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import Cookies from 'js-cookie';
import { useDispatch, useSelector } from 'react-redux';
import {
  Package,
  Truck,
  CheckCircle2,
  MapPin,
  CreditCard,
  ChevronRight,
  RotateCcw,
  Star,
  ArrowLeft,
  Clock,
  XCircle,
  HelpCircle,
  AlertCircle,
  Printer,
  Check
} from 'lucide-react';
import { toast } from 'react-toastify';
import { getOrderDetailsByOrderId, cancelOrderRequest } from '@/redux-store/Order/action';
import { getOrderStatusRank } from '@/redux-store/Order/orderUtils';
import { AddToCartRequest } from '@/redux-store/cart/action';

const formatCurrency = (amount) => {
  const num = typeof amount === 'number' ? amount : parseFloat(amount) || 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
};

// Shared styles, matching the cart and checkout pages
const primaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-yellow-400 hover:bg-yellow-500 active:scale-[0.99] text-black font-semibold shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500/50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
const secondaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-200 dark:border-gray-800 font-medium hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
const statusBadgeClass = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold w-fit';

export default function OrderDetailsPage() {
  const params = useParams();
  const dispatch = useDispatch();

  const orderId = params?.orderId;
  const orderDetails = useSelector((state) => state?.OrderReducer?.orderDetails);
  const isDetailsLoading = useSelector((state) => state?.OrderReducer?.isDetailsLoading);
  const detailsError = useSelector((state) => state?.OrderReducer?.detailsError);
  const cancellingOrderId = useSelector((state) => state?.OrderReducer?.cancellingOrderId);

  const [rating, setRating] = useState(0);
  const [hasRated, setHasRated] = useState(false);
  const [requested, setRequested] = useState(false);

  const fetchDetails = () => {
    const token = Cookies.get('usertoken');
    Promise.resolve(orderId && token ? dispatch(getOrderDetailsByOrderId({ orderId, usertoken: token })) : null)
      .finally(() => setRequested(true));
  };

  useEffect(() => {
    fetchDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, orderId]);

  // Only show the order that belongs to this URL (the store may still hold a previously viewed one)
  const order = orderDetails?.id === orderId ? orderDetails : null;

  const handleBuyAgain = async (item) => {
    const token = Cookies.get('usertoken');
    if (!token) {
      toast.error('Please login first');
      return;
    }
    // The cart action shows its own success/error toast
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

  const handleCancel = async () => {
    const token = Cookies.get('usertoken');
    if (!token || !order) return;
    if (!window.confirm(`Cancel order #${order.orderNumber}?`)) return;
    await dispatch(cancelOrderRequest({ orderId: order.id, usertoken: token, remarks: 'Cancelled by customer' }));
  };

  const handleRatingSubmit = () => {
    if (rating === 0) {
      toast.warn('Please select a star rating first');
      return;
    }
    setHasRated(true);
    toast.success('Thank you for rating this product!');
  };

  // Loading skeleton (same placeholder style as the cart)
  if (!requested || (isDetailsLoading && !order)) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 animate-pulse">
          <div className="h-4 w-40 rounded-md bg-foreground/10 mb-3"></div>
          <div className="h-9 w-72 max-w-full rounded-lg bg-foreground/10 mb-8"></div>
          <div className="h-28 rounded-xl bg-foreground/10 mb-6"></div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 h-64 rounded-xl bg-foreground/10"></div>
            <div className="lg:col-span-4 h-64 rounded-2xl bg-foreground/10"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-[60vh] bg-background text-foreground flex flex-col items-center justify-center px-4 py-16 text-center">
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/30 ring-8 ring-red-50/50 dark:ring-red-950/10">
          <AlertCircle className="h-12 w-12 text-red-500" strokeWidth={1.5} />
        </div>
        <h2 className="text-2xl font-bold tracking-tight mb-2">Order not available</h2>
        <p className="mb-8 max-w-sm text-sm text-gray-500 dark:text-gray-400">
          {detailsError || 'We could not find this order.'}
        </p>
        <div className="flex gap-3">
          <button onClick={fetchDetails} className={`${secondaryButtonClass} px-6 py-2.5 text-sm`}>
            Try again
          </button>
          <Link href="/account/orders" className={`${primaryButtonClass} px-6 py-2.5 text-sm`}>
            My orders
          </Link>
        </div>
      </div>
    );
  }

  const isDelivered = order.status === 'DELIVERED';
  const isCancelled = order.status === 'CANCELLED';
  const currentRank = getOrderStatusRank(order.status);
  const isCancelling = cancellingOrderId === order.id;
  const totalItemCount = (order.items || []).reduce((acc, item) => acc + (item.quantity || 1), 0);
  const cancelEntry = (order.statusHistory || []).find((h) => h?.newStatus === 'CANCELLED');

  const timeline = [
    { title: 'Ordered', desc: order.awaitingPayment ? order.paymentStatusLabel : 'Order placed', done: true },
    { title: 'Confirmed', desc: 'Verified by seller', done: currentRank >= getOrderStatusRank('CONFIRMED') },
    { title: 'Shipped', desc: 'Handed to courier', done: currentRank >= getOrderStatusRank('SHIPPED') },
    { title: 'Out for Delivery', desc: 'Assigned to courier', done: currentRank >= getOrderStatusRank('OUT_FOR_DELIVERY') },
    {
      title: 'Delivered',
      desc: isDelivered ? `Delivered${order.deliveredDate ? ` on ${order.deliveredDate}` : ''}` : `Expected by ${order.expectedDelivery || 'soon'}`,
      done: isDelivered,
    },
  ];

  // Status badge, colored like the cart and checkout pills
  const statusBadge = isDelivered ? (
    <span className={`${statusBadgeClass} bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400`}>
      <CheckCircle2 className="w-3.5 h-3.5" />
      {order.statusLabel}
    </span>
  ) : isCancelled ? (
    <span className={`${statusBadgeClass} bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400`}>
      <XCircle className="w-3.5 h-3.5" />
      {order.statusLabel}
    </span>
  ) : order.awaitingPayment ? (
    <span className={`${statusBadgeClass} bg-yellow-100 dark:bg-yellow-500/15 text-yellow-800 dark:text-yellow-300`}>
      <Clock className="w-3.5 h-3.5" />
      {order.paymentStatusLabel}
    </span>
  ) : (
    <span className={`${statusBadgeClass} bg-gray-100 dark:bg-gray-800 text-foreground`}>
      <Truck className="w-3.5 h-3.5" />
      {order.statusLabel}
    </span>
  );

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
          <div className="min-w-0">
            <nav className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-1.5">
              <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
              <ChevronRight className="w-3 h-3" />
              <Link href="/account/orders" className="hover:text-foreground transition-colors">Orders</Link>
              <ChevronRight className="w-3 h-3" />
              <span className="font-medium text-foreground truncate">#{order.orderNumber || order.id}</span>
            </nav>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight break-all">
              Order #{order.orderNumber || order.id}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
              {statusBadge}
              <span className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
                <Clock className="w-3.5 h-3.5" />
                Placed on {order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button onClick={() => window.print()} className={`${secondaryButtonClass} px-4 py-2 text-sm`}>
              <Printer className="w-4 h-4" />
              Print
            </button>
            <Link href="/account/orders" className={`${secondaryButtonClass} px-4 py-2 text-sm`}>
              <ArrowLeft className="w-4 h-4" />
              All orders
            </Link>
          </div>
        </div>

        {/* Delivery Progress / Cancelled notice */}
        {isCancelled ? (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-4 sm:p-5">
            <XCircle className="w-5 h-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold text-red-700 dark:text-red-400">This order was cancelled</p>
              <p className="mt-0.5 text-red-700/80 dark:text-red-400/80">
                {cancelEntry?.changedAt
                  ? `Cancelled on ${new Date(cancelEntry.changedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
                  : 'Cancelled'}
                {cancelEntry?.remarks ? ` · ${cancelEntry.remarks}` : ''}
              </p>
            </div>
          </div>
        ) : (
          <section className="mb-6 rounded-xl border border-gray-200 dark:border-gray-800 p-5 sm:p-6" aria-label="Delivery progress">
            <h2 className="mb-6 flex items-center gap-2 text-base font-semibold">
              <Truck className="w-4 h-4" />
              Delivery progress
            </h2>

            <ol className="flex flex-col sm:flex-row gap-5 sm:gap-0">
              {timeline.map((step, idx) => {
                const isNext = !step.done && (idx === 0 || timeline[idx - 1].done);
                return (
                  <li key={step.title} className="relative flex sm:flex-1 sm:flex-col items-start sm:items-center gap-3 sm:gap-2 sm:text-center">
                    {/* Connector from the previous step */}
                    {idx > 0 && (
                      <span
                        aria-hidden="true"
                        className={`hidden sm:block absolute top-4 right-1/2 h-0.5 w-full ${
                          step.done ? 'bg-foreground' : 'bg-gray-200 dark:bg-gray-800'
                        }`}
                      />
                    )}
                    <span
                      className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        step.done
                          ? 'bg-foreground text-background'
                          : isNext
                          ? 'bg-yellow-400 text-black'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {step.done ? <Check className="w-4 h-4" strokeWidth={3} /> : idx + 1}
                    </span>
                    <div>
                      <h4 className={`text-sm font-semibold ${step.done || isNext ? '' : 'text-gray-400 dark:text-gray-500'}`}>
                        {step.title}
                      </h4>
                      <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">{step.desc}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {/* Layout: Items column + Summary column */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* Left: Items & Rating */}
          <div className="lg:col-span-8 flex flex-col gap-4">

            {/* Items Card */}
            <section className="rounded-xl border border-gray-200 dark:border-gray-800" aria-label="Items in this order">
              <h2 className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-800 px-4 sm:px-5 py-4 text-base font-semibold">
                <Package className="w-4 h-4" />
                Items in this order ({(order.items || []).length})
              </h2>

              <div className="divide-y divide-gray-200 dark:divide-gray-800 px-4 sm:px-5">
                {(order.items || []).map((item, idx) => (
                  <div key={item.id || idx} className="group flex flex-col sm:flex-row sm:items-center gap-4 py-4">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <Link
                        href={`/products/${item.productId || ''}`}
                        className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-lg bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-2 overflow-hidden"
                      >
                        <img
                          src={item.productImage || '/placeholder-image.jpg'}
                          alt={item.productName || 'Product'}
                          className="max-h-full max-w-full object-contain mix-blend-multiply dark:mix-blend-normal group-hover:scale-105 transition-transform duration-300"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/products/${item.productId || ''}`}
                          className="text-sm sm:text-base font-semibold leading-snug line-clamp-2 hover:underline underline-offset-2"
                        >
                          {item.productName}
                        </Link>
                        <p className="mt-1 text-sm">
                          <span className="font-bold tabular-nums">{formatCurrency(item.lineTotal)}</span>
                          <span className="ml-1 text-xs text-gray-500 dark:text-gray-400">
                            {formatCurrency(item.price)} × {item.quantity || 1}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleBuyAgain(item)}
                      className={`${secondaryButtonClass} shrink-0 self-start sm:self-auto px-4 py-2 text-xs`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Buy again
                    </button>
                  </div>
                ))}
              </div>

              {order.canCancel && (
                <div className="flex justify-end border-t border-gray-200 dark:border-gray-800 px-4 sm:px-5 py-3">
                  <button
                    onClick={handleCancel}
                    disabled={isCancelling}
                    className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    {isCancelling ? 'Cancelling...' : 'Cancel order'}
                  </button>
                </div>
              )}
            </section>

            {/* Rating Section */}
            {isDelivered && (
              <section className="rounded-xl border border-gray-200 dark:border-gray-800 p-4 sm:p-5">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Star className="w-4 h-4 fill-yellow-400 text-yellow-500" />
                  Rate your experience
                </h2>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  How satisfied are you with the quality and delivery of this order?
                </p>

                {hasRated ? (
                  <p className="mt-4 flex items-center gap-2 rounded-lg bg-green-50 dark:bg-green-950/30 p-3 text-xs font-semibold text-green-700 dark:text-green-400">
                    <CheckCircle2 className="w-4 h-4" />
                    Thank you! Your feedback has been registered.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setRating(s)}
                          className="p-1 hover:scale-110 transition-transform cursor-pointer"
                          aria-label={`${s} star${s > 1 ? 's' : ''}`}
                        >
                          <Star
                            className={`w-7 h-7 ${
                              s <= rating ? 'fill-yellow-400 text-yellow-500' : 'text-gray-300 dark:text-gray-600 hover:text-yellow-400'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <button onClick={handleRatingSubmit} className={`${primaryButtonClass} px-5 py-2 text-sm`}>
                      Submit rating
                    </button>
                  </div>
                )}
              </section>
            )}

          </div>

          {/* Right: Summary, Address, Payment, Help (same cards as the cart sidebar) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-36 space-y-4">

            {/* Price Details */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-5 sm:p-6">
              <h2 className="text-lg font-bold">Order summary</h2>

              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between items-center">
                  <dt className="text-gray-500 dark:text-gray-400">Price ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})</dt>
                  <dd className="font-semibold tabular-nums">{formatCurrency(order.summary.subTotal)}</dd>
                </div>
                <div className="flex justify-between items-center">
                  <dt className="text-gray-500 dark:text-gray-400">Discount</dt>
                  {order.summary.discount > 0 ? (
                    <dd className="font-semibold text-green-600 dark:text-green-400 tabular-nums">-{formatCurrency(order.summary.discount)}</dd>
                  ) : (
                    <dd className="text-gray-400 tabular-nums">₹0</dd>
                  )}
                </div>
                <div className="flex justify-between items-center">
                  <dt className="text-gray-500 dark:text-gray-400">Delivery</dt>
                  {order.summary.deliveryFee > 0 ? (
                    <dd className="font-semibold tabular-nums">{formatCurrency(order.summary.deliveryFee)}</dd>
                  ) : (
                    <dd className="font-semibold text-green-600 dark:text-green-400">FREE</dd>
                  )}
                </div>
                {order.summary.tax > 0 && (
                  <div className="flex justify-between items-center">
                    <dt className="text-gray-500 dark:text-gray-400">Taxes & GST</dt>
                    <dd className="font-semibold tabular-nums">{formatCurrency(order.summary.tax)}</dd>
                  </div>
                )}
                <div className="flex justify-between items-baseline gap-2 border-t border-gray-200 dark:border-gray-800 pt-4">
                  <dt className="text-base font-semibold">{order.isPaid ? 'Total paid' : 'Order total'}</dt>
                  <dd className="text-2xl font-extrabold tabular-nums">{formatCurrency(order.summary.totalAmount)}</dd>
                </div>
              </dl>
            </div>

            {/* Delivery Address */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <MapPin className="w-4 h-4" />
                Delivery address
              </h3>
              <p className="mt-3 text-sm font-semibold">{order.shippingAddress.fullName}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                {[order.shippingAddress.street, order.shippingAddress.city, order.shippingAddress.state].filter(Boolean).join(', ')} - {order.shippingAddress.pincode}
              </p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Phone: <span className="font-medium text-foreground">{order.shippingAddress.mobile}</span>
              </p>
            </div>

            {/* Payment Method */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <CreditCard className="w-4 h-4" />
                Payment
              </h3>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">{order.paymentMethodLabel}</span>
                <span
                  className={`${statusBadgeClass} ${
                    order.isPaid
                      ? 'bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400'
                      : order.awaitingPayment
                      ? 'bg-yellow-100 dark:bg-yellow-500/15 text-yellow-800 dark:text-yellow-300'
                      : 'bg-gray-100 dark:bg-gray-800 text-foreground'
                  }`}
                >
                  {order.paymentStatusLabel}
                </span>
              </div>
            </div>

            {/* Need Help CTA */}
            <div className="rounded-2xl border border-yellow-200 dark:border-yellow-500/30 bg-yellow-50/60 dark:bg-yellow-500/10 p-4 sm:p-5 text-xs">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <HelpCircle className="w-4 h-4" />
                Need help with this order?
              </h3>
              <p className="mt-1.5 text-gray-600 dark:text-gray-400">
                Contact our customer support for return, replacement, or invoice queries.
              </p>
              <Link
                href="/policy/returns"
                className="mt-2 inline-flex items-center gap-1 font-semibold hover:underline underline-offset-2"
              >
                Returns &amp; refund policy
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

          </aside>

        </div>
      </div>
    </div>
  );
}
