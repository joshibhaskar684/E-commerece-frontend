'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import { useDispatch, useSelector } from 'react-redux';
import {
  MapPin,
  CreditCard,
  Truck,
  ShieldCheck,
  RotateCcw,
  ArrowRight,
  Plus,
  Lock,
  ChevronRight,
  RefreshCw,
  Tag,
  Check,
  Building2,
  Smartphone,
  Banknote,
  Wallet,
  Package,
  AlertCircle,
  X
} from 'lucide-react';
import {
  SiGooglepay,
  SiPaytm,
  SiPhonepe,
  SiRazorpay
} from 'react-icons/si';
import { toast } from 'react-toastify';
import NoItemFound from '@/components/Cart/NoItemFound';
import { CartSkeltonLoader } from '@/components/Cart/CartSkeltonLoader';
import { GetCartRequest, ClearCartRequest } from '@/redux-store/cart/action';
import { GetUser } from '@/redux-store/user/action';
import { GetAddresses, AddAddress, toOrderAddressSnapshot } from '@/redux-store/address/action';
import {
  CreateCheckoutOrder,
  InitiatePayment,
  VerifyPayment,
  PollPaymentStatus,
  ResetCheckout
} from '@/redux-store/checkout/action';
import { cancelOrderRequest } from '@/redux-store/Order/action';
import { PAYMENT_METHOD_LABELS, ORDER_STATUS_LABELS } from '@/redux-store/Order/orderUtils';
import { loadRazorpayScript } from '@/utils/razorpay';

// Helper function to safely extract numbers from price
const getSafePrice = (priceVal) => {
  if (priceVal === undefined || priceVal === null) return 0;
  if (typeof priceVal === 'number') return priceVal;
  const numericString = priceVal.toString().replace(/[^0-9.]/g, '');
  return parseFloat(numericString) || 0;
};

// Backend converts amounts to paise exactly, so every amount sent must have at most 2 decimals
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

// Formatter for Indian Rupees
const formatCurrency = (amount) => {
  const safeAmount = getSafePrice(amount);
  return `₹${safeAmount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

// Extractor for cart items array from any response shape
const extractItems = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.items)) return data.items;
  if (data.data && Array.isArray(data.data.items)) return data.data.items;
  if (Array.isArray(data.data)) return data.data;
  if (data.cart && Array.isArray(data.cart.items)) return data.cart.items;
  return [];
};

// Extractor for summary object
const extractSummary = (data) => {
  if (!data) return null;
  if (data.summary) return data.summary;
  if (data.data?.summary) return data.data.summary;
  if (data.cart?.summary) return data.cart.summary;
  return null;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Available Indian States for address
const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi NCR', 'Chandigarh', 'Jammu and Kashmir', 'Ladakh'
];

// UI option -> backend PaymentMethod enum and the Razorpay method to open on
const PAYMENT_OPTIONS = {
  upi: { backend: 'UPI', razorpayMethod: 'upi' },
  card: { backend: 'CREDIT_CARD', razorpayMethod: 'card' },
  netbanking: { backend: 'NET_BANKING', razorpayMethod: 'netbanking' },
  wallet: { backend: 'WALLET', razorpayMethod: 'wallet' },
  cod: { backend: 'COD', razorpayMethod: null },
};

const ONLINE_METHODS = [
  { id: 'upi', title: 'UPI (Google Pay, PhonePe, Paytm, Any UPI)', icon: Smartphone },
  { id: 'card', title: 'Credit / Debit / ATM Card', icon: CreditCard },
  { id: 'netbanking', title: 'Net Banking', icon: Building2 },
  { id: 'wallet', title: 'Wallets', icon: Wallet },
];

const EMPTY_ADDRESS = {
  fullName: '',
  phoneNumber: '',
  pincode: '',
  street: '',
  houseNumber: '',
  city: '',
  state: 'Delhi NCR',
  landmark: '',
  addressType: 'HOME',
};

const PAYMENT_CONFIRM_ATTEMPTS = 5;
const PAYMENT_CONFIRM_INTERVAL_MS = 3000;

// Shared styles, matching the cart page
// Width and corner radius are left out so each input can set its own without conflicting classes
const inputBaseClass =
  'border border-gray-200 dark:border-gray-800 bg-background px-3 py-2.5 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500 transition-all';
const inputClass = `w-full rounded-lg ${inputBaseClass}`;
const labelClass = 'block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1';
const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-full bg-yellow-400 hover:bg-yellow-500 active:scale-[0.99] text-black font-semibold shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500/50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-full border border-gray-200 dark:border-gray-800 font-medium hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
const optionCardClass = (selected) =>
  `rounded-xl border p-4 transition-all ${
    selected
      ? 'border-yellow-400 bg-yellow-50/60 dark:bg-yellow-500/10 ring-1 ring-yellow-400'
      : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'
  }`;

// One checkout step: numbered header, optional "Change" pill once done, body while active
function StepCard({ number, title, summary, isActive, isDone, onChange, changeDisabled, headerExtra, children }) {
  return (
    <section
      className={`rounded-xl border bg-background transition-colors ${
        isActive ? 'border-yellow-400 ring-1 ring-yellow-400' : 'border-gray-200 dark:border-gray-800'
      }`}
    >
      <div className="flex items-center justify-between gap-3 p-4 sm:p-5">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
              isDone
                ? 'bg-foreground text-background'
                : isActive
                ? 'bg-yellow-400 text-black'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
            }`}
          >
            {isDone ? <Check className="w-4 h-4" strokeWidth={3} /> : number}
          </span>
          <div className="min-w-0">
            <h2 className={`text-base sm:text-lg font-semibold ${!isActive && !isDone ? 'text-gray-500 dark:text-gray-400' : ''}`}>
              {title}
            </h2>
            {summary && (
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 truncate">{summary}</p>
            )}
          </div>
        </div>

        {isDone && onChange ? (
          <button
            type="button"
            onClick={onChange}
            disabled={changeDisabled}
            className={`${secondaryButtonClass} shrink-0 px-3.5 py-1.5 text-xs font-semibold`}
          >
            Change
          </button>
        ) : (
          headerExtra
        )}
      </div>

      {isActive && (
        <div className="border-t border-gray-200 dark:border-gray-800 p-4 sm:p-5">
          {children}
        </div>
      )}
    </section>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const dispatch = useDispatch();

  const reduxCartData = useSelector((state) => state?.CartReducer?.cartdata);
  const currentUser = useSelector((state) => state?.UserReducer?.user);
  const savedAddresses = useSelector((state) => state?.AddressReducer?.addresses);
  const isSavingAddress = useSelector((state) => state?.AddressReducer?.isSaving);
  const checkout = useSelector((state) => state?.CheckOutReducer);

  const addresses = useMemo(() => savedAddresses || [], [savedAddresses]);
  const checkoutOrder = checkout?.order;
  const checkoutOrderKey = checkout?.orderKey;
  const checkoutPayment = checkout?.payment;

  const [initialLoading, setInitialLoading] = useState(true);
  const [activeStep, setActiveStep] = useState(1); // 1: Address, 2: Order Summary, 3: Payment
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderCompleted, setOrderCompleted] = useState(false);

  // Address Management
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showAddAddressForm, setShowAddAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState(EMPTY_ADDRESS);

  // Payment Selection
  const [paymentMethod, setPaymentMethod] = useState('upi'); // 'upi', 'card', 'netbanking', 'wallet', 'cod'

  // COD confirmation code
  const [captchaCode, setCaptchaCode] = useState('482');
  const [captchaInput, setCaptchaInput] = useState('');

  // Coupons
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  const mountedRef = useRef(true);
  const completedRef = useRef(false);
  const initialCheckoutRef = useRef(checkout);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // A finished checkout must not be reused by the next visit
      if (completedRef.current) {
        dispatch(ResetCheckout());
      }
    };
  }, [dispatch]);

  // Prefills the new-address form from the user's profile
  const openAddressForm = (profile = currentUser) => {
    setNewAddress({
      ...EMPTY_ADDRESS,
      fullName: profile?.name || '',
      phoneNumber: (profile?.mobileno || '').toString().replace(/\D/g, '').slice(-10),
    });
    setShowAddAddressForm(true);
  };

  // Fetch cart, profile and saved addresses
  useEffect(() => {
    const leftover = initialCheckoutRef.current?.order;
    if (leftover && (leftover.paymentStatus === 'SUCCESS' || leftover.paymentMethod === 'COD')) {
      dispatch(ResetCheckout());
    }

    const usertoken = Cookies.get('usertoken');
    const requests = usertoken
      ? [
          dispatch(GetCartRequest({ usertoken })),
          dispatch(GetUser({ token: usertoken })),
          dispatch(GetAddresses({ usertoken })),
        ]
      : [];

    Promise.all(requests)
      .then(([, userRes, addressRes]) => {
        // First-time buyers have no saved address: open the form straight away
        if (mountedRef.current && addressRes?.success && addressRes.data.length === 0) {
          openAddressForm(userRes?.data);
        }
      })
      .finally(() => {
        if (mountedRef.current) setInitialLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // Generate random captcha for COD
  const refreshCaptcha = () => {
    const randomCode = Math.floor(100 + Math.random() * 900).toString();
    setCaptchaCode(randomCode);
    setCaptchaInput('');
  };

  const items = extractItems(reduxCartData);
  const summary = extractSummary(reduxCartData);

  // Line items exactly as they will be sent to the backend
  const orderLines = useMemo(() => {
    return items.map((item) => {
      const price = round2(getSafePrice(item?.price ?? item?.priceAtAddTime));
      const quantity = item?.quantity || 1;
      return { item, price, quantity, lineTotal: round2(price * quantity) };
    });
  }, [items]);

  // Price calculations
  const subTotal = round2(orderLines.reduce((acc, line) => acc + line.lineTotal, 0));
  const couponDiscount = appliedCoupon ? round2(appliedCoupon.discountAmount) : 0;
  const totalDiscount = round2(getSafePrice(summary?.discount) + couponDiscount);
  const deliveryFee = 0; // Free delivery promotion
  const tax = round2(getSafePrice(summary?.tax));
  const totalAmount = Math.max(0, round2(subTotal - totalDiscount + deliveryFee + tax));
  const totalItemCount = orderLines.reduce((acc, line) => acc + line.quantity, 0);

  // Selected address, falling back to the default (or first) saved address
  const selectedAddress =
    addresses.find((a) => a.id === selectedAddressId) ||
    addresses.find((a) => a.isDefault) ||
    addresses[0] ||
    null;
  const selectedAddressKey = selectedAddress?.id || null;
  const isCod = paymentMethod === 'cod';

  // Identifies what an order was built from; a different key means a new order is needed
  const orderKey = useMemo(() => {
    const lines = orderLines.map((l) => `${l.item?.productId}:${l.quantity}:${l.price}`).join(',');
    return `${selectedAddressKey}|${isCod ? 'COD' : 'ONLINE'}|${appliedCoupon?.code || ''}|${lines}`;
  }, [orderLines, selectedAddressKey, isCod, appliedCoupon]);

  const isUnpaidOrder = (order) =>
    Boolean(order) && order.orderStatus === 'PLACED' && order.paymentStatus !== 'SUCCESS';

  // Order created in this checkout whose Razorpay payment was opened but not completed
  const hasPendingPayment =
    !orderCompleted &&
    isUnpaidOrder(checkoutOrder) &&
    checkoutOrder.paymentMethod !== 'COD' &&
    checkoutOrderKey === orderKey &&
    checkoutPayment?.orderId === checkoutOrder.id;

  // Estimated delivery calculation (3 days from now)
  const deliveryDateFormatted = useMemo(() => {
    const date = new Date();
    date.setDate(date.getDate() + 3);
    return date.toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }, []);

  // Handle Address Save
  const handleSaveNewAddress = async (e) => {
    e.preventDefault();
    const usertoken = Cookies.get('usertoken');
    const res = await dispatch(AddAddress({ usertoken, address: newAddress }));
    if (!res?.success) {
      toast.error(res?.error || 'Could not save the address');
      return;
    }
    setSelectedAddressId(res.data.id);
    setShowAddAddressForm(false);
    setNewAddress(EMPTY_ADDRESS);
    setActiveStep(2);
    toast.success('Address saved successfully!');
  };

  // Handle Apply Coupon
  const handleApplyCoupon = (e) => {
    e.preventDefault();
    const cleanCode = couponCode.trim().toUpperCase();
    if (!cleanCode) return;

    if (cleanCode === 'QUICK50') {
      const discount = round2(Math.min(50, subTotal * 0.2));
      setAppliedCoupon({ code: cleanCode, discountAmount: discount, description: 'Flat ₹50 off on your order' });
      toast.success(`Coupon QUICK50 applied! ${formatCurrency(discount)} saved.`);
      setCouponCode('');
    } else if (cleanCode === 'WELCOME10') {
      const discount = Math.round(subTotal * 0.1);
      setAppliedCoupon({ code: cleanCode, discountAmount: discount, description: '10% instant discount applied' });
      toast.success('Coupon WELCOME10 applied! 10% saved.');
      setCouponCode('');
    } else if (cleanCode === 'FREESHIP') {
      setAppliedCoupon({ code: cleanCode, discountAmount: 0, description: 'Free Express Shipping unlocked' });
      toast.success('Coupon FREESHIP applied!');
      setCouponCode('');
    } else {
      toast.error('Invalid coupon code. Try QUICK50 or WELCOME10');
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    toast.info('Coupon removed');
  };

  // Reuses the order created earlier in this checkout, or creates a new one in the backend
  const ensureOrder = async (usertoken) => {
    if (isUnpaidOrder(checkoutOrder) && checkoutOrderKey === orderKey) {
      return checkoutOrder;
    }

    // Cart, address, coupon or COD/online choice changed: cancel the old unpaid order so it doesn't linger
    if (isUnpaidOrder(checkoutOrder)) {
      await dispatch(cancelOrderRequest({
        orderId: checkoutOrder.id,
        usertoken,
        remarks: 'Replaced by an updated checkout',
        silent: true,
      }));
    }

    const res = await dispatch(CreateCheckoutOrder({
      usertoken,
      orderKey,
      order: {
        paymentMethod: PAYMENT_OPTIONS[paymentMethod].backend,
        discountAmount: totalDiscount,
        shippingCharge: deliveryFee,
        taxAmount: tax,
        addressSnapshot: toOrderAddressSnapshot(selectedAddress),
        items: orderLines.map(({ item, price, quantity, lineTotal }) => ({
          productId: item?.productId,
          productName: item?.productName,
          productImages: item?.productImage ? [item.productImage] : [],
          price,
          originalPrice: price,
          quantity,
          discountAmount: 0,
          subtotal: lineTotal,
        })),
      },
    }));
    return res?.success ? res.data : null;
  };

  // The backend keeps one payment per order, so a retry reuses the Razorpay order already created
  const ensurePayment = async (usertoken, order, method) => {
    if (checkoutPayment?.orderId === order.id && checkoutPayment?.gatewayOrderId) {
      return checkoutPayment;
    }
    const res = await dispatch(InitiatePayment({
      usertoken,
      orderId: order.id,
      paymentMethod: PAYMENT_OPTIONS[method].backend,
    }));
    return res?.success ? res.data : null;
  };

  const finishCheckout = (usertoken, message) => {
    completedRef.current = true;
    // Backend removes the purchased items from the cart; refresh it so the navbar count updates
    dispatch(GetCartRequest({ usertoken }));
    if (!mountedRef.current) return;
    setOrderCompleted(true);
    setIsProcessing(false);
    toast.success(message);
  };

  const waitForPaymentConfirmation = async (usertoken, orderId) => {
    for (let attempt = 0; attempt < PAYMENT_CONFIRM_ATTEMPTS; attempt++) {
      const res = await dispatch(PollPaymentStatus({ usertoken, orderId }));
      const status = res?.data?.paymentStatus;
      if (status === 'SUCCESS' || status === 'FAILED') return status;
      if (!mountedRef.current) return null;
      await sleep(PAYMENT_CONFIRM_INTERVAL_MS);
    }
    return null;
  };

  const handlePaymentSuccess = async (usertoken, order, response, method) => {
    const result = await dispatch(VerifyPayment({
      usertoken,
      orderId: order.id,
      razorpayOrderId: response.razorpay_order_id,
      razorpayPaymentId: response.razorpay_payment_id,
      razorpaySignature: response.razorpay_signature,
      paymentMethod: PAYMENT_OPTIONS[method].backend,
    }));

    if (result?.success) {
      finishCheckout(usertoken, 'Payment successful! Your order is confirmed.');
      return;
    }

    // Verification request failed: ask the backend, which also checks Razorpay directly
    const status = await waitForPaymentConfirmation(usertoken, order.id);
    if (status === 'SUCCESS') {
      finishCheckout(usertoken, 'Payment successful! Your order is confirmed.');
      return;
    }
    if (!mountedRef.current) return;
    setIsProcessing(false);
    if (status === 'FAILED') {
      toast.error(`We could not verify this payment. Please contact support with order #${order.orderNumber}.`);
    } else {
      toast.warn('We are still confirming your payment. Please check My Orders in a few minutes before paying again.');
    }
  };

  const handlePaymentDismiss = async (usertoken, order) => {
    if (!mountedRef.current) return;
    setIsProcessing(false);
    toast.info('Payment not completed. Your order is saved, you can retry the payment.');

    // A UPI payment approved in the app can still complete after the window is closed
    const res = await dispatch(PollPaymentStatus({ usertoken, orderId: order.id }));
    if (res?.data?.paymentStatus === 'SUCCESS') {
      finishCheckout(usertoken, 'Payment received! Your order is confirmed.');
    }
  };

  const openRazorpay = async (usertoken, order, payment, method) => {
    const loaded = await loadRazorpayScript();
    if (!loaded) {
      toast.error('Could not load the payment window. Check your connection and try again.');
      return false;
    }
    if (!payment?.razorpayKeyId || !payment?.gatewayOrderId) {
      toast.error('Online payment is not available right now. Please try again later.');
      return false;
    }

    const address = order.addressSnapshot || {};
    const razorpay = new window.Razorpay({
      key: payment.razorpayKeyId,
      amount: Math.round(Number(payment.totalAmount) * 100),
      currency: payment.currency || 'INR',
      order_id: payment.gatewayOrderId,
      name: 'Quick',
      description: `Order #${order.orderNumber}`,
      image: `${window.location.origin}/QuickLogo.png`,
      prefill: {
        name: currentUser?.name || address.fullName || '',
        email: currentUser?.email || '',
        contact: address.phoneNumber || currentUser?.mobileno || '',
        method: PAYMENT_OPTIONS[method].razorpayMethod,
      },
      notes: {
        orderId: order.id,
        orderNumber: order.orderNumber,
      },
      theme: { color: '#2874f0' },
      handler: (response) => {
        handlePaymentSuccess(usertoken, order, response, method);
      },
      modal: {
        confirm_close: true,
        ondismiss: () => {
          handlePaymentDismiss(usertoken, order);
        },
      },
    });

    // Razorpay keeps its window open after a failed attempt so the user can retry
    razorpay.on('payment.failed', (response) => {
      toast.error(response?.error?.description || 'Payment failed. Please try again or use another method.');
    });

    razorpay.open();
    return true;
  };

  // Handle Order Placement
  const handlePlaceOrder = async () => {
    if (isProcessing) return;

    const usertoken = Cookies.get('usertoken');
    if (!usertoken) {
      toast.error('Please login first to place an order');
      return;
    }

    if (items.length === 0) {
      toast.warn('Your cart is empty');
      return;
    }

    if (!selectedAddress) {
      toast.error('Please select a delivery address');
      setActiveStep(1);
      return;
    }

    if (isCod && captchaInput.trim() !== captchaCode) {
      toast.error('Incorrect captcha code. Please re-enter.');
      refreshCaptcha();
      return;
    }

    const method = paymentMethod;
    setIsProcessing(true);
    let waitingOnRazorpay = false;

    try {
      const order = await ensureOrder(usertoken);
      if (!order) return;

      if (method === 'cod') {
        // No online payment for COD: the order stays PLACED with payment PENDING, so empty the cart here
        await dispatch(ClearCartRequest({ usertoken, silent: true }));
        finishCheckout(usertoken, 'Order placed successfully! 🎉');
        return;
      }

      const payment = await ensurePayment(usertoken, order, method);
      if (!payment) return;

      // Razorpay callbacks (success / dismiss) end the processing state from here on
      waitingOnRazorpay = await openRazorpay(usertoken, order, payment, method);
    } finally {
      if (!waitingOnRazorpay && !completedRef.current && mountedRef.current) {
        setIsProcessing(false);
      }
    }
  };

  const processingLabel = checkout?.isCreatingOrder
    ? 'Creating your order...'
    : checkout?.isInitiatingPayment
    ? 'Opening secure payment...'
    : checkout?.isVerifyingPayment
    ? 'Verifying payment...'
    : 'Complete payment in the Razorpay window...';

  // 1. Initial Loading Skeleton (same as the cart page)
  if (initialLoading) {
    return <CartSkeltonLoader />;
  }

  // 2. Order Success Screen
  if (orderCompleted && checkoutOrder) {
    const order = checkoutOrder;
    const address = order.addressSnapshot || {};
    const isCodOrder = order.paymentMethod === 'COD';

    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="mx-auto max-w-xl px-4 py-10 sm:py-16">
          <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-background p-6 sm:p-8 text-center shadow-sm animate-in zoom-in-95 duration-200">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-yellow-400 text-black">
              <Check className="h-8 w-8" strokeWidth={3} />
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {isCodOrder ? 'Order placed!' : 'Payment successful!'}
            </h1>
            <p className="mt-1.5 text-sm text-gray-500 dark:text-gray-400">
              {isCodOrder
                ? 'Thank you for shopping with us. Please keep the amount ready at delivery.'
                : 'Thank you for shopping with us. Your payment was received and your order is confirmed.'}
            </p>

            <dl className="mt-6 space-y-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-4 text-left text-sm">
              <div className="flex justify-between items-center gap-3 border-b border-gray-200 dark:border-gray-800 pb-3">
                <dt className="text-gray-500 dark:text-gray-400">Order ID</dt>
                <dd className="font-mono font-bold tracking-wider">#{order.orderNumber}</dd>
              </div>
              <div className="flex justify-between items-center gap-3">
                <dt className="text-gray-500 dark:text-gray-400">Order status</dt>
                <dd className="font-semibold">{ORDER_STATUS_LABELS[order.orderStatus] || order.orderStatus}</dd>
              </div>
              <div className="flex justify-between items-center gap-3">
                <dt className="text-gray-500 dark:text-gray-400">Estimated delivery</dt>
                <dd className="flex items-center gap-1 font-semibold text-green-600 dark:text-green-400">
                  <Truck className="w-4 h-4" />
                  {deliveryDateFormatted}
                </dd>
              </div>
              <div className="flex justify-between items-center gap-3">
                <dt className="text-gray-500 dark:text-gray-400">Payment method</dt>
                <dd className="font-semibold">{PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod}</dd>
              </div>
              <div className="flex justify-between items-baseline gap-3">
                <dt className="text-gray-500 dark:text-gray-400">{isCodOrder ? 'Pay on delivery' : 'Total paid'}</dt>
                <dd className="text-lg font-extrabold tabular-nums">{formatCurrency(order.finalAmount ?? order.totalAmount)}</dd>
              </div>
              <div className="border-t border-gray-200 dark:border-gray-800 pt-3">
                <dt className="mb-0.5 text-gray-500 dark:text-gray-400">Delivering to</dt>
                <dd className="text-xs leading-relaxed">
                  <span className="font-semibold">{address.fullName}</span> ({address.phoneNumber})<br />
                  {[address.houseNumber, address.street, address.city, address.state].filter(Boolean).join(', ')} - {address.pincode}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => router.push(`/account/orders/${order.id}`)}
                className={`${primaryButtonClass} flex-1 px-5 py-3 text-sm`}
              >
                <Package className="w-4 h-4" />
                View order details
              </button>
              <button
                onClick={() => router.push('/products')}
                className={`${secondaryButtonClass} flex-1 px-5 py-3 text-sm`}
              >
                Continue shopping
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. Empty Cart State (same as the cart page)
  if (!items || items.length === 0) {
    return (
      <div className="bg-background text-foreground">
        <NoItemFound />
      </div>
    );
  }

  const isAddressStepDone = activeStep > 1;
  const isSummaryStepDone = activeStep > 2;

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* Promo strip in the brand yellow */}
      <div className="bg-yellow-400 text-black">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-medium">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Secure checkout · Payments protected by Razorpay</span>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">

        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <nav className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-1.5">
              <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
              <ChevronRight className="w-3 h-3" />
              <Link href="/account/cart" className="hover:text-foreground transition-colors">Cart</Link>
              <ChevronRight className="w-3 h-3" />
              <span className="font-medium text-foreground">Checkout</span>
            </nav>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Checkout</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} · 3 quick steps to place your order
            </p>
          </div>

          <Link href="/account/cart" className={`${secondaryButtonClass} px-4 py-2 text-sm self-start sm:self-auto`}>
            Back to cart
          </Link>
        </div>

        {/* Layout: Steps column + Order Summary column */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* LEFT: 3-Step Checkout Flow */}
          <div className="lg:col-span-8 flex flex-col gap-4">

            {/* ================= STEP 1: DELIVERY ADDRESS ================= */}
            <StepCard
              number={1}
              title="Delivery address"
              isActive={activeStep === 1}
              isDone={isAddressStepDone}
              onChange={() => setActiveStep(1)}
              changeDisabled={isProcessing}
              summary={
                isAddressStepDone && selectedAddress
                  ? `${selectedAddress.fullName} — ${selectedAddress.houseNumber}, ${selectedAddress.city} - ${selectedAddress.pincode}`
                  : null
              }
            >
              <div className="space-y-3">
                {addresses.length === 0 && !showAddAddressForm && (
                  <p className="text-sm text-gray-500 dark:text-gray-400">You have no saved addresses yet.</p>
                )}

                {/* Saved Addresses List */}
                {addresses.map((addr) => {
                  const isSelected = selectedAddressKey === addr.id;
                  return (
                    <div
                      key={addr.id}
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`${optionCardClass(isSelected)} cursor-pointer flex items-start gap-3`}
                    >
                      <input
                        type="radio"
                        name="deliveryAddress"
                        checked={isSelected}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="mt-1 size-4 accent-yellow-500 cursor-pointer"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold">{addr.fullName}</span>
                          <span className="rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">
                            {addr.addressType === 'WORK' ? 'Work' : 'Home'}
                          </span>
                          {addr.isDefault && (
                            <span className="rounded-full bg-yellow-100 dark:bg-yellow-500/15 px-2 py-0.5 text-[11px] font-semibold text-yellow-800 dark:text-yellow-300">
                              Default
                            </span>
                          )}
                          <span className="text-xs text-gray-500 dark:text-gray-400">{addr.phoneNumber}</span>
                        </div>

                        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                          {addr.houseNumber}, {addr.street}, {addr.city}, {addr.state} -{' '}
                          <span className="font-semibold text-foreground">{addr.pincode}</span>
                        </p>

                        {addr.landmark && (
                          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Landmark: {addr.landmark}</p>
                        )}

                        {isSelected && (
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveStep(2);
                              }}
                              className={`${primaryButtonClass} px-5 py-2.5 text-sm`}
                            >
                              Deliver here
                              <ArrowRight className="w-4 h-4" />
                            </button>
                            <span className="flex items-center gap-1 text-xs font-medium text-green-600 dark:text-green-400">
                              <Truck className="w-3.5 h-3.5" />
                              Delivery by {deliveryDateFormatted}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Add New Address */}
                {!showAddAddressForm ? (
                  <button
                    type="button"
                    onClick={() => openAddressForm()}
                    className="w-full rounded-xl border border-dashed border-gray-300 dark:border-gray-700 px-4 py-3 text-sm font-semibold flex items-center justify-center gap-2 hover:border-yellow-400 hover:bg-yellow-50/60 dark:hover:bg-yellow-500/10 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add a new delivery address
                  </button>
                ) : (
                  <form
                    onSubmit={handleSaveNewAddress}
                    className="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold flex items-center gap-2">
                        <MapPin className="w-4 h-4" />
                        Add a new delivery address
                      </h3>
                      {addresses.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowAddAddressForm(false)}
                          className="p-1.5 rounded-full text-gray-400 hover:text-foreground hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                          aria-label="Close address form"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className={labelClass} htmlFor="addr-name">Full name *</label>
                        <input
                          id="addr-name"
                          type="text"
                          required
                          placeholder="e.g. John Doe"
                          value={newAddress.fullName}
                          onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass} htmlFor="addr-phone">10-digit mobile number *</label>
                        <input
                          id="addr-phone"
                          type="tel"
                          required
                          maxLength={10}
                          placeholder="e.g. 9876543210"
                          value={newAddress.phoneNumber}
                          onChange={(e) => setNewAddress({ ...newAddress, phoneNumber: e.target.value.replace(/\D/g, '') })}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass} htmlFor="addr-pincode">Pincode *</label>
                        <input
                          id="addr-pincode"
                          type="text"
                          required
                          maxLength={6}
                          placeholder="e.g. 110001"
                          value={newAddress.pincode}
                          onChange={(e) => setNewAddress({ ...newAddress, pincode: e.target.value.replace(/\D/g, '') })}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass} htmlFor="addr-street">Locality / area *</label>
                        <input
                          id="addr-street"
                          type="text"
                          required
                          placeholder="e.g. Connaught Place"
                          value={newAddress.street}
                          onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelClass} htmlFor="addr-house">Flat, house no., building, company, apartment *</label>
                      <input
                        id="addr-house"
                        type="text"
                        required
                        placeholder="e.g. Flat 301, Tower 2, Green Heights"
                        value={newAddress.houseNumber}
                        onChange={(e) => setNewAddress({ ...newAddress, houseNumber: e.target.value })}
                        className={inputClass}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div>
                        <label className={labelClass} htmlFor="addr-city">City / district *</label>
                        <input
                          id="addr-city"
                          type="text"
                          required
                          placeholder="e.g. New Delhi"
                          value={newAddress.city}
                          onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass} htmlFor="addr-state">State *</label>
                        <select
                          id="addr-state"
                          value={newAddress.state}
                          onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                          className={`${inputClass} cursor-pointer`}
                        >
                          {INDIAN_STATES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className={labelClass} htmlFor="addr-landmark">Landmark (optional)</label>
                        <input
                          id="addr-landmark"
                          type="text"
                          placeholder="e.g. Near Metro Gate"
                          value={newAddress.landmark}
                          onChange={(e) => setNewAddress({ ...newAddress, landmark: e.target.value })}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    {/* Address Type */}
                    <div>
                      <span className={labelClass}>Address type</span>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { id: 'HOME', label: 'Home', hint: 'All day delivery' },
                          { id: 'WORK', label: 'Work', hint: '10 AM - 5 PM' },
                        ].map((type) => {
                          const isTypeSelected = newAddress.addressType === type.id;
                          return (
                            <button
                              key={type.id}
                              type="button"
                              aria-pressed={isTypeSelected}
                              onClick={() => setNewAddress({ ...newAddress, addressType: type.id })}
                              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                isTypeSelected
                                  ? 'border-yellow-400 bg-yellow-400 text-black'
                                  : 'border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-gray-800'
                              }`}
                            >
                              {type.label}
                              <span className={`ml-1 font-normal ${isTypeSelected ? 'text-black/70' : 'text-gray-500 dark:text-gray-400'}`}>
                                · {type.hint}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={isSavingAddress}
                        className={`${primaryButtonClass} px-5 py-2.5 text-sm`}
                      >
                        {isSavingAddress ? 'Saving...' : 'Save and deliver here'}
                      </button>
                      {addresses.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowAddAddressForm(false)}
                          className={`${secondaryButtonClass} px-5 py-2.5 text-sm`}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>
            </StepCard>

            {/* ================= STEP 2: ORDER SUMMARY ================= */}
            <StepCard
              number={2}
              title="Review items"
              isActive={activeStep === 2}
              isDone={isSummaryStepDone}
              onChange={() => setActiveStep(2)}
              changeDisabled={isProcessing}
              summary={
                activeStep !== 2
                  ? `${totalItemCount} ${totalItemCount === 1 ? 'item' : 'items'} · Delivery by ${deliveryDateFormatted}`
                  : null
              }
            >
              <div className="divide-y divide-gray-200 dark:divide-gray-800">
                {orderLines.map(({ item, price, quantity, lineTotal }, idx) => {
                  const imageSrc = item?.productImage || item?.images?.[0] || '/placeholder-image.jpg';

                  return (
                    <div key={item?.productId || item?.id || idx} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-lg bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-1.5 overflow-hidden">
                        <img
                          src={imageSrc}
                          alt={item?.productName || 'Product'}
                          className="max-h-full max-w-full object-contain mix-blend-multiply dark:mix-blend-normal"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm sm:text-base font-semibold line-clamp-2">
                          {item?.productName || 'Product Item'}
                        </h4>
                        <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                          Qty {quantity}
                          {quantity > 1 && <> · {formatCurrency(price)} each</>}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-green-600 dark:text-green-400">
                          <Truck className="w-3.5 h-3.5" />
                          Free delivery by {deliveryDateFormatted}
                        </p>
                      </div>

                      <p className="shrink-0 text-sm sm:text-base font-bold tabular-nums">
                        {formatCurrency(lineTotal)}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 pt-4 border-t border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  Order confirmation will be sent to your registered account.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveStep(3)}
                  className={`${primaryButtonClass} w-full sm:w-auto px-6 py-3 text-sm`}
                >
                  Continue to payment
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </StepCard>

            {/* ================= STEP 3: PAYMENT OPTIONS ================= */}
            <StepCard
              number={3}
              title="Payment"
              isActive={activeStep === 3}
              isDone={false}
              summary={activeStep === 3 ? 'Choose how you want to pay' : null}
              headerExtra={
                <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-gray-500 dark:text-gray-400">
                  <Lock className="w-3.5 h-3.5" />
                  Encrypted
                </span>
              }
            >
              <div className="space-y-3">

                {/* Online payment options (completed in the Razorpay window) */}
                {ONLINE_METHODS.map((option) => {
                  const isSelected = paymentMethod === option.id;
                  return (
                    <div key={option.id} className={optionCardClass(isSelected)}>
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={isSelected}
                          disabled={isProcessing}
                          onChange={() => setPaymentMethod(option.id)}
                          className="size-4 accent-yellow-500 cursor-pointer"
                        />
                        <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
                          <span className="flex items-center gap-2 text-sm sm:text-base font-semibold">
                            <option.icon className="w-4 h-4 shrink-0" />
                            {option.title}
                          </span>
                          {option.id === 'upi' && (
                            <div className="hidden sm:flex items-center gap-2 shrink-0">
                              <SiGooglepay className="text-xl" />
                              <SiPhonepe className="text-base text-purple-600" />
                              <SiPaytm className="text-lg text-sky-500" />
                            </div>
                          )}
                          {option.id === 'card' && (
                            <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                              {['VISA', 'MasterCard', 'RuPay'].map((brand) => (
                                <span
                                  key={brand}
                                  className="rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-[10px] font-semibold text-gray-600 dark:text-gray-300"
                                >
                                  {brand}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </label>

                      {isSelected && (
                        <p className="mt-3 pl-7 text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1.5">
                          <SiRazorpay className="text-sm shrink-0" />
                          You&apos;ll enter your payment details securely in the Razorpay window after clicking Pay.
                        </p>
                      )}
                    </div>
                  );
                })}

                {/* Cash on Delivery (COD) */}
                <div className={optionCardClass(isCod)}>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={isCod}
                      disabled={isProcessing}
                      onChange={() => setPaymentMethod('cod')}
                      className="size-4 accent-yellow-500 cursor-pointer"
                    />
                    <div className="flex-1 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm sm:text-base font-semibold">
                        <Banknote className="w-4 h-4 shrink-0" />
                        Cash on Delivery
                      </span>
                      <span className="rounded-full bg-green-50 dark:bg-green-950/30 px-2.5 py-0.5 text-[11px] font-semibold text-green-700 dark:text-green-400">
                        Pay at doorstep
                      </span>
                    </div>
                  </label>

                  {isCod && (
                    <div className="mt-3 pl-7 space-y-3">
                      <p className="text-xs text-gray-600 dark:text-gray-400">
                        Pay cash or UPI to the delivery partner on arrival. To confirm your order, enter the code shown below.
                      </p>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="rounded-lg bg-gray-100 dark:bg-gray-800 px-3.5 py-1.5 font-mono text-lg font-extrabold tracking-widest select-none">
                          {captchaCode}
                        </div>
                        <button
                          type="button"
                          onClick={refreshCaptcha}
                          className="p-2 rounded-full text-gray-500 hover:text-foreground hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                          title="Refresh code"
                          aria-label="Refresh code"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <input
                          type="text"
                          maxLength={3}
                          placeholder="Enter code"
                          aria-label="Confirmation code"
                          value={captchaInput}
                          onChange={(e) => setCaptchaInput(e.target.value)}
                          className={`${inputBaseClass} w-32 rounded-full text-center font-mono tracking-widest`}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Unpaid order from an earlier attempt in this checkout */}
                {hasPendingPayment && !isProcessing && (
                  <div className="flex items-start gap-2 rounded-xl border border-yellow-200 dark:border-yellow-500/30 bg-yellow-50 dark:bg-yellow-500/10 p-3 text-xs text-yellow-900 dark:text-yellow-200">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Order <span className="font-mono font-bold">#{checkoutOrder.orderNumber}</span> is waiting for payment.
                      Click retry to complete it, no new order will be created.
                    </span>
                  </div>
                )}

                {/* PLACE ORDER BUTTON */}
                <div className="pt-3">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handlePlaceOrder}
                    className={`${primaryButtonClass} w-full px-6 py-4 text-base`}
                  >
                    {isProcessing ? (
                      <>
                        <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        {isCod ? 'Placing your order...' : processingLabel}
                      </>
                    ) : (
                      <>
                        {isCod
                          ? 'Confirm order'
                          : hasPendingPayment
                          ? `Retry payment of ${formatCurrency(checkoutPayment?.totalAmount ?? totalAmount)}`
                          : `Pay ${formatCurrency(totalAmount)}`}
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                  {!isCod && (
                    <p className="mt-2 flex items-center justify-center gap-1 text-center text-xs text-gray-500 dark:text-gray-400">
                      <Lock className="w-3 h-3" />
                      Payments are processed securely by Razorpay. We never see or store your card details.
                    </p>
                  )}
                </div>
              </div>
            </StepCard>

          </div>

          {/* RIGHT: Order Summary Sidebar (same as the cart page) */}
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
                  {totalDiscount > 0 ? (
                    <dd className="font-semibold text-green-600 dark:text-green-400 tabular-nums">-{formatCurrency(totalDiscount)}</dd>
                  ) : (
                    <dd className="text-gray-400 tabular-nums">₹0.00</dd>
                  )}
                </div>

                <div className="flex justify-between items-center">
                  <dt className="text-gray-500 dark:text-gray-400">Delivery</dt>
                  <dd className="font-semibold text-green-600 dark:text-green-400">FREE</dd>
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
              {totalDiscount > 0 && (
                <p className="mt-3 rounded-lg bg-green-50 dark:bg-green-950/30 p-2.5 text-center text-xs font-semibold text-green-700 dark:text-green-400">
                  You will save {formatCurrency(totalDiscount)} on this order!
                </p>
              )}

              {/* Delivery address preview */}
              {selectedAddress && (
                <div className="mt-4 border-t border-gray-200 dark:border-gray-800 pt-4 text-xs">
                  <p className="mb-1 flex items-center gap-1 font-semibold">
                    <MapPin className="w-3.5 h-3.5" />
                    Delivering to {selectedAddress.fullName}
                  </p>
                  <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
                    {selectedAddress.houseNumber}, {selectedAddress.street}, {selectedAddress.city} - {selectedAddress.pincode}
                  </p>
                </div>
              )}
            </div>

            {/* Coupons Card */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Tag className="w-4 h-4" />
                Apply coupon
              </h3>

              {appliedCoupon ? (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-yellow-300 dark:border-yellow-500/30 bg-yellow-50 dark:bg-yellow-500/10 p-3">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-extrabold">{appliedCoupon.code}</span>
                    <p className="mt-0.5 text-[11px] text-gray-600 dark:text-gray-400">{appliedCoupon.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    disabled={isProcessing}
                    className="shrink-0 text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <>
                  <form onSubmit={handleApplyCoupon} className="mt-3 flex gap-2">
                    <input
                      type="text"
                      placeholder="Enter coupon code"
                      aria-label="Coupon code"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className={`${inputBaseClass} w-full min-w-0 rounded-full uppercase font-mono tracking-wider`}
                    />
                    <button
                      type="submit"
                      disabled={isProcessing}
                      className="shrink-0 rounded-full bg-foreground text-background px-4 text-xs font-semibold hover:bg-foreground/90 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Apply
                    </button>
                  </form>
                  <p className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">Try QUICK50 or WELCOME10</p>
                </>
              )}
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
