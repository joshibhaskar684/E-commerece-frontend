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
  Printer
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

  if (!requested || (isDetailsLoading && !order)) {
    return (
      <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6 animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-48"></div>
          <div className="h-28 bg-gray-200 rounded-2xl"></div>
          <div className="h-24 bg-gray-200 rounded-2xl"></div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 h-64 bg-gray-200 rounded-2xl"></div>
            <div className="h-64 bg-gray-200 rounded-2xl"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center">
          <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-1">Order not available</h2>
          <p className="text-gray-500 text-sm mb-6">
            {detailsError || 'We could not find this order.'}
          </p>
          <div className="flex gap-3">
            <button
              onClick={fetchDetails}
              className="flex-1 py-2.5 px-4 border border-gray-300 hover:bg-gray-100 text-gray-700 text-sm font-bold rounded-lg cursor-pointer"
            >
              Try Again
            </button>
            <Link
              href="/account/orders"
              className="flex-1 py-2.5 px-4 bg-[#2874f0] hover:bg-[#1b63d9] text-white text-sm font-bold rounded-lg"
            >
              My Orders
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isDelivered = order.status === 'DELIVERED';
  const isCancelled = order.status === 'CANCELLED';
  const currentRank = getOrderStatusRank(order.status);
  const isCancelling = cancellingOrderId === order.id;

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

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">

        {/* Back Link & Breadcrumbs */}
        <div className="flex items-center justify-between pb-3 border-b border-gray-200">
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#2874f0] hover:text-[#1b63d9] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to All Orders
          </Link>

          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
            <span>Order #{order.orderNumber || order.id}</span>
          </div>
        </div>

        {/* Header Hero Card */}
        <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 text-white p-5 sm:p-6 rounded-2xl shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs uppercase tracking-wider text-blue-200 font-semibold">
              Order Details
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              #{order.orderNumber || order.id}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Placed on {order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 ${
              isDelivered
                ? 'bg-emerald-400 text-emerald-950'
                : isCancelled
                ? 'bg-red-400 text-red-950'
                : 'bg-amber-300 text-amber-950'
            }`}>
              {isDelivered && <CheckCircle2 className="w-3.5 h-3.5" />}
              {isCancelled && <XCircle className="w-3.5 h-3.5" />}
              {!isDelivered && !isCancelled && <Truck className="w-3.5 h-3.5" />}
              {order.statusLabel}
            </span>

            <button
              onClick={() => window.print()}
              className="py-1.5 px-3 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold border border-white/20 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </div>

        {/* Tracking Timeline */}
        {!isCancelled && (
          <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-5 sm:p-6">
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide mb-6 flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#2874f0]" />
              Delivery Progress
            </h3>

            <div className="relative flex flex-col sm:flex-row justify-between gap-6 sm:gap-2">
              {timeline.map((step, idx) => (
                <div key={idx} className="flex-1 flex sm:flex-col items-start sm:items-center text-left sm:text-center gap-3 sm:gap-2 relative">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                    step.done ? 'bg-emerald-600 text-white shadow-xs' : 'bg-gray-200 text-gray-600'
                  }`}>
                    {step.done ? '✓' : idx + 1}
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-gray-900">{step.title}</h4>
                    <p className="text-[11px] text-gray-500 mt-0.5">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Main 2-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

          {/* Left 2 Cols: Items & Reviews */}
          <div className="lg:col-span-2 space-y-6">

            {/* Items Card */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-5 sm:p-6 space-y-4">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide pb-3 border-b border-gray-100 flex items-center gap-2">
                <Package className="w-4 h-4 text-[#2874f0]" />
                Items Ordered ({(order.items || []).length})
              </h3>

              <div className="divide-y divide-gray-100">
                {(order.items || []).map((item, idx) => (
                  <div key={item.id || idx} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-20 h-20 bg-gray-50 border border-gray-200 rounded-lg p-1.5 shrink-0 flex items-center justify-center overflow-hidden">
                        <img
                          src={item.productImage || '/placeholder-image.jpg'}
                          alt={item.productName || 'Product'}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <Link
                          href={`/products/${item.productId || ''}`}
                          className="font-bold text-sm sm:text-base text-gray-900 hover:text-blue-600 line-clamp-2 transition-colors"
                        >
                          {item.productName}
                        </Link>
                        <p className="text-sm font-extrabold text-gray-900">
                          {formatCurrency(item.price)}
                          <span className="text-xs font-normal text-gray-500 ml-1">× {item.quantity || 1}</span>
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleBuyAgain(item)}
                      className="py-2 px-4 border border-gray-300 hover:bg-gray-100 text-gray-800 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Buy Again
                    </button>
                  </div>
                ))}
              </div>

              {order.canCancel && (
                <div className="pt-3 border-t border-gray-100 flex justify-end">
                  <button
                    onClick={handleCancel}
                    disabled={isCancelling}
                    className="py-2 px-4 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg border border-red-200 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isCancelling ? 'Cancelling...' : 'Cancel Order'}
                  </button>
                </div>
              )}
            </div>

            {/* Rating Section */}
            {isDelivered && (
              <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-5 sm:p-6 space-y-3">
                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                  Rate Your Experience
                </h3>
                <p className="text-xs text-gray-500">
                  How satisfied are you with the quality and delivery of this order?
                </p>

                {hasRated ? (
                  <div className="p-3 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-bold flex items-center gap-2 border border-emerald-200">
                    <CheckCircle2 className="w-4 h-4" />
                    Thank you! Your feedback has been registered.
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setRating(s)}
                          className="p-1 hover:scale-110 transition-transform cursor-pointer"
                        >
                          <Star
                            className={`w-7 h-7 ${
                              s <= rating
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-gray-300 hover:text-amber-400'
                            }`}
                          />
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={handleRatingSubmit}
                      className="py-2 px-5 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      Submit Rating
                    </button>
                  </div>
                )}
              </div>
            )}

          </div>

          {/* Right Col: Price Breakdown & Delivery Address */}
          <div className="space-y-6">

            {/* Price Details */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide pb-2 border-b border-gray-100">
                Price Breakdown
              </h3>

              <div className="space-y-2 text-xs text-gray-600">
                <div className="flex justify-between">
                  <span>List Price</span>
                  <span className="font-semibold text-gray-900">{formatCurrency(order.summary.subTotal)}</span>
                </div>
                {order.summary.discount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount</span>
                    <span className="font-bold">-{formatCurrency(order.summary.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery Charges</span>
                  {order.summary.deliveryFee > 0 ? (
                    <span className="font-semibold text-gray-900">{formatCurrency(order.summary.deliveryFee)}</span>
                  ) : (
                    <span className="font-bold text-emerald-600 uppercase">FREE</span>
                  )}
                </div>
                {order.summary.tax > 0 && (
                  <div className="flex justify-between">
                    <span>Tax (GST)</span>
                    <span className="font-semibold text-gray-900">{formatCurrency(order.summary.tax)}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-gray-100 flex justify-between items-baseline font-bold text-sm text-gray-900">
                  <span>{order.isPaid ? 'Total Paid' : 'Order Total'}</span>
                  <span className="text-lg text-[#2874f0]">{formatCurrency(order.summary.totalAmount)}</span>
                </div>
              </div>
            </div>

            {/* Delivery Address */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-5 space-y-2">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide pb-2 border-b border-gray-100 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-gray-500" />
                Delivery Address
              </h3>

              <p className="text-xs font-bold text-gray-900 mt-2">
                {order.shippingAddress.fullName}
              </p>
              <p className="text-xs text-gray-600 leading-relaxed">
                {[order.shippingAddress.street, order.shippingAddress.city, order.shippingAddress.state].filter(Boolean).join(', ')} - {order.shippingAddress.pincode}
              </p>
              <p className="text-xs text-gray-500 pt-1">
                Phone: <span className="font-semibold text-gray-800">{order.shippingAddress.mobile}</span>
              </p>
            </div>

            {/* Payment Method */}
            <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-5 space-y-2">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide pb-2 border-b border-gray-100 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-gray-500" />
                Payment Method
              </h3>
              <p className="text-xs font-semibold text-gray-800">
                {order.paymentMethodLabel}
              </p>
              <p className={`text-[11px] font-bold px-2.5 py-1 rounded-md w-fit border ${
                order.isPaid
                  ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                  : order.awaitingPayment
                  ? 'text-amber-700 bg-amber-50 border-amber-200'
                  : 'text-gray-700 bg-gray-50 border-gray-200'
              }`}>
                Payment Status: {order.paymentStatusLabel}
              </p>
            </div>

            {/* Need Help CTA */}
            <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-blue-900">
                <HelpCircle className="w-4 h-4 text-[#2874f0]" />
                Need help with this order?
              </div>
              <p className="text-gray-600">
                Contact our customer support for return, replacement, or invoice queries.
              </p>
              <Link
                href="/policy/returns"
                className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline pt-1"
              >
                Returns & Refund Policy
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
