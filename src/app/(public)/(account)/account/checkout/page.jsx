'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import { useDispatch, useSelector } from 'react-redux';
import {
  CheckCircle2,
  MapPin,
  CreditCard,
  Truck,
  ShieldCheck,
  ShoppingBag,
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
  AlertCircle
} from 'lucide-react';
import {
  SiGooglepay,
  SiPaytm,
  SiPhonepe,
  SiRazorpay
} from 'react-icons/si';
import { toast } from 'react-toastify';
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
    ? 'CREATING YOUR ORDER...'
    : checkout?.isInitiatingPayment
    ? 'OPENING SECURE PAYMENT...'
    : checkout?.isVerifyingPayment
    ? 'VERIFYING PAYMENT...'
    : 'COMPLETE PAYMENT IN THE RAZORPAY WINDOW...';

  // 1. Initial Loading Skeleton
  if (initialLoading) {
    return (
      <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto animate-pulse">
          <div className="h-10 bg-gray-200 rounded-lg w-64 mb-6"></div>
          <div className="flex flex-col lg:flex-row gap-8">
            <div className="w-full lg:w-2/3 space-y-4">
              <div className="h-44 bg-gray-200 rounded-xl"></div>
              <div className="h-44 bg-gray-200 rounded-xl"></div>
              <div className="h-44 bg-gray-200 rounded-xl"></div>
            </div>
            <div className="w-full lg:w-1/3">
              <div className="h-80 bg-gray-200 rounded-xl"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Order Success Screen
  if (orderCompleted && checkoutOrder) {
    const order = checkoutOrder;
    const address = order.addressSnapshot || {};
    const isCodOrder = order.paymentMethod === 'COD';

    return (
      <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="max-w-xl w-full bg-white rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8 text-center animate-in zoom-in-95 duration-200">
          <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner">
            <CheckCircle2 className="w-12 h-12 stroke-[2.5]" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            {isCodOrder ? 'Order Placed Successfully!' : 'Payment Successful!'}
          </h1>
          <p className="text-gray-500 text-sm mt-1.5">
            {isCodOrder
              ? 'Thank you for shopping with us. Please keep the amount ready at delivery.'
              : 'Thank you for shopping with us. Your payment was received and your order is confirmed.'}
          </p>

          <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-4 my-6 text-left space-y-2.5 text-xs sm:text-sm">
            <div className="flex justify-between items-center pb-2 border-b border-blue-100">
              <span className="text-gray-500 font-medium">Order ID</span>
              <span className="font-bold text-gray-900 tracking-wider font-mono">
                #{order.orderNumber}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500 font-medium">Order Status</span>
              <span className="font-semibold text-gray-800">
                {ORDER_STATUS_LABELS[order.orderStatus] || order.orderStatus}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500 font-medium">Estimated Delivery</span>
              <span className="font-semibold text-emerald-700 flex items-center gap-1">
                <Truck className="w-4 h-4" />
                {deliveryDateFormatted}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500 font-medium">Payment Method</span>
              <span className="font-semibold text-gray-800">
                {PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500 font-medium">
                {isCodOrder ? 'Amount Payable on Delivery' : 'Total Paid'}
              </span>
              <span className="font-extrabold text-[#2874f0] text-base">
                {formatCurrency(order.finalAmount ?? order.totalAmount)}
              </span>
            </div>
            <div className="pt-2 border-t border-blue-100">
              <span className="text-gray-500 block mb-0.5 font-medium">Delivering To</span>
              <p className="text-gray-800 font-medium text-xs leading-relaxed">
                <span className="font-bold">{address.fullName}</span> ({address.phoneNumber})<br />
                {[address.houseNumber, address.street, address.city, address.state].filter(Boolean).join(', ')} - {address.pincode}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => router.push(`/account/orders/${order.id}`)}
              className="flex-1 py-3.5 px-4 bg-[#2874f0] hover:bg-[#1b63d9] text-white font-bold text-sm rounded-lg shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Package className="w-4 h-4" />
              View Order Details
            </button>
            <button
              onClick={() => router.push('/products')}
              className="flex-1 py-3.5 px-4 border border-gray-300 hover:bg-gray-50 text-gray-700 font-bold text-sm rounded-lg transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Empty Cart State
  if (!items || items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center">
          <div className="w-20 h-20 bg-blue-50 text-[#2874f0] rounded-full flex items-center justify-center mx-auto mb-4">
            <ShoppingBag className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Your Cart is Empty</h2>
          <p className="text-gray-500 text-sm mb-6">
            Looks like you haven&apos;t added any items to your cart yet. Explore our top products and start shopping!
          </p>
          <Link
            href="/products"
            className="inline-flex items-center justify-center w-full py-3.5 px-6 rounded-lg bg-[#2874f0] hover:bg-[#1b63d9] text-white font-bold text-sm shadow-sm transition-all"
          >
            Explore Products
            <ArrowRight className="ml-2 w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">

        {/* Navigation Breadcrumb & Security Assurance Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-gray-200">
          <div>
            <div className="flex items-center gap-2 text-xs text-gray-500 font-medium mb-1">
              <Link href="/account/cart" className="hover:text-blue-600 transition-colors">
                Cart
              </Link>
              <ChevronRight className="w-3 h-3 text-gray-400" />
              <span className="text-gray-900 font-semibold">Checkout</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 flex items-center gap-2.5">
              Secure Checkout
              <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                100% Safe & Verified
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-gray-600 bg-white border border-gray-200 px-3 py-1.5 rounded-lg shadow-xs">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>256-Bit SSL Bank Grade Encryption</span>
          </div>
        </div>

        {/* Main Grid: Steps Column (Left) + Order Summary Sidebar (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* LEFT: 3-Step Checkout Flow */}
          <div className="lg:col-span-8 space-y-4">

            {/* ================= STEP 1: DELIVERY ADDRESS ================= */}
            <div className="bg-white rounded-xl shadow-xs border border-gray-200 overflow-hidden transition-all">

              {/* Header */}
              <div
                className={`p-4 sm:p-5 flex items-center justify-between transition-colors ${
                  activeStep === 1 ? 'bg-[#2874f0] text-white' : 'bg-gray-50 text-gray-800 border-b border-gray-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`w-7 h-7 rounded-md flex items-center justify-center font-bold text-xs sm:text-sm ${
                    activeStep === 1 ? 'bg-white text-[#2874f0]' : 'bg-emerald-600 text-white'
                  }`}>
                    {activeStep > 1 ? <Check className="w-4 h-4 stroke-[3]" /> : '1'}
                  </span>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold uppercase tracking-wide">
                      Delivery Address
                    </h2>
                    {activeStep > 1 && selectedAddress && (
                      <p className="text-xs text-gray-600 mt-0.5 line-clamp-1">
                        <span className="font-bold text-gray-900">{selectedAddress.fullName}</span> — {selectedAddress.houseNumber}, {selectedAddress.city} - {selectedAddress.pincode}
                      </p>
                    )}
                  </div>
                </div>

                {activeStep > 1 && (
                  <button
                    onClick={() => setActiveStep(1)}
                    disabled={isProcessing}
                    className="px-3 py-1.5 text-xs font-bold text-[#2874f0] bg-white border border-blue-200 hover:bg-blue-50 rounded-md transition-colors shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    CHANGE
                  </button>
                )}
              </div>

              {/* Step 1 Body (When Active) */}
              {activeStep === 1 && (
                <div className="p-4 sm:p-6 space-y-4">

                  {/* Saved Addresses List */}
                  {addresses.length === 0 && !showAddAddressForm && (
                    <p className="text-sm text-gray-500">You have no saved addresses yet.</p>
                  )}

                  <div className="space-y-3">
                    {addresses.map((addr) => {
                      const isSelected = selectedAddressKey === addr.id;
                      return (
                        <div
                          key={addr.id}
                          onClick={() => setSelectedAddressId(addr.id)}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex items-start gap-3.5 ${
                            isSelected
                              ? 'border-[#2874f0] bg-blue-50/40 shadow-xs'
                              : 'border-gray-200 hover:border-gray-300 bg-white'
                          }`}
                        >
                          <input
                            type="radio"
                            name="deliveryAddress"
                            checked={isSelected}
                            onChange={() => setSelectedAddressId(addr.id)}
                            className="mt-1 size-4 text-[#2874f0] focus:ring-[#2874f0] cursor-pointer"
                          />

                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className="text-sm font-bold text-gray-900">
                                {addr.fullName}
                              </span>
                              <span className="text-xs font-semibold px-2 py-0.5 rounded text-gray-600 bg-gray-100 uppercase tracking-wider">
                                {addr.addressType === 'WORK' ? '🏢 Work' : '🏠 Home'}
                              </span>
                              {addr.isDefault && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded text-emerald-700 bg-emerald-50 border border-emerald-200 uppercase">
                                  Default
                                </span>
                              )}
                              <span className="text-xs text-gray-500 font-semibold">
                                {addr.phoneNumber}
                              </span>
                            </div>

                            <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                              {addr.houseNumber}, {addr.street}, {addr.city}, {addr.state} -{' '}
                              <span className="font-bold text-gray-900">{addr.pincode}</span>
                            </p>

                            {addr.landmark && (
                              <p className="text-xs text-gray-500 mt-0.5">
                                Landmark: {addr.landmark}
                              </p>
                            )}

                            {isSelected && (
                              <div className="mt-4 pt-3 border-t border-blue-100 flex items-center justify-between">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveStep(2);
                                  }}
                                  className="py-2.5 px-6 bg-[#fb641b] hover:bg-[#e85a14] active:scale-[0.99] text-white text-xs sm:text-sm font-bold rounded-lg shadow-sm transition-all cursor-pointer flex items-center gap-2"
                                >
                                  DELIVER HERE
                                  <ArrowRight className="w-4 h-4" />
                                </button>
                                <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                                  <Truck className="w-3.5 h-3.5" />
                                  Delivery by {deliveryDateFormatted}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add New Address Accordion / Toggle */}
                  {!showAddAddressForm ? (
                    <button
                      type="button"
                      onClick={() => openAddressForm()}
                      className="w-full py-3 px-4 border border-dashed border-gray-300 hover:border-blue-500 hover:bg-blue-50/30 text-blue-600 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      ADD A NEW DELIVERY ADDRESS
                    </button>
                  ) : (
                    <form onSubmit={handleSaveNewAddress} className="mt-4 p-5 rounded-xl border border-blue-200 bg-blue-50/20 space-y-4">
                      <div className="flex items-center justify-between pb-2 border-b border-gray-200">
                        <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-blue-600" />
                          Add New Delivery Address
                        </h3>
                        {addresses.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowAddAddressForm(false)}
                            className="text-xs text-gray-500 hover:text-gray-800 font-semibold"
                          >
                            Cancel
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. John Doe"
                            value={newAddress.fullName}
                            onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
                            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">10-Digit Mobile Number *</label>
                          <input
                            type="tel"
                            required
                            maxLength={10}
                            placeholder="e.g. 9876543210"
                            value={newAddress.phoneNumber}
                            onChange={(e) => setNewAddress({ ...newAddress, phoneNumber: e.target.value.replace(/\D/g, '') })}
                            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">Pincode *</label>
                          <input
                            type="text"
                            required
                            maxLength={6}
                            placeholder="e.g. 110001"
                            value={newAddress.pincode}
                            onChange={(e) => setNewAddress({ ...newAddress, pincode: e.target.value.replace(/\D/g, '') })}
                            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">Locality / Area *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Connaught Place"
                            value={newAddress.street}
                            onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
                            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                          Flat, House no., Building, Company, Apartment *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Flat 301, Tower 2, Green Heights"
                          value={newAddress.houseNumber}
                          onChange={(e) => setNewAddress({ ...newAddress, houseNumber: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">City / District *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. New Delhi"
                            value={newAddress.city}
                            onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">State *</label>
                          <select
                            value={newAddress.state}
                            onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer"
                          >
                            {INDIAN_STATES.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">Landmark (Optional)</label>
                          <input
                            type="text"
                            placeholder="e.g. Near Metro Gate"
                            value={newAddress.landmark}
                            onChange={(e) => setNewAddress({ ...newAddress, landmark: e.target.value })}
                            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Address Type */}
                      <div className="pt-2">
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">Address Type</label>
                        <div className="flex gap-4">
                          <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                            <input
                              type="radio"
                              name="addrType"
                              checked={newAddress.addressType === 'HOME'}
                              onChange={() => setNewAddress({ ...newAddress, addressType: 'HOME' })}
                              className="text-blue-600 focus:ring-blue-500"
                            />
                            <span>Home (All day delivery)</span>
                          </label>
                          <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                            <input
                              type="radio"
                              name="addrType"
                              checked={newAddress.addressType === 'WORK'}
                              onChange={() => setNewAddress({ ...newAddress, addressType: 'WORK' })}
                              className="text-blue-600 focus:ring-blue-500"
                            />
                            <span>Work (Delivery between 10 AM - 5 PM)</span>
                          </label>
                        </div>
                      </div>

                      <div className="pt-2 flex gap-3">
                        <button
                          type="submit"
                          disabled={isSavingAddress}
                          className="py-2.5 px-6 bg-[#fb641b] hover:bg-[#e85a14] text-white text-xs sm:text-sm font-bold rounded-lg shadow-sm transition-all cursor-pointer disabled:opacity-60"
                        >
                          {isSavingAddress ? 'SAVING...' : 'SAVE AND DELIVER HERE'}
                        </button>
                        {addresses.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowAddAddressForm(false)}
                            className="py-2.5 px-4 border border-gray-300 text-gray-700 hover:bg-gray-100 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            CANCEL
                          </button>
                        )}
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>

            {/* ================= STEP 2: ORDER SUMMARY ================= */}
            <div className="bg-white rounded-xl shadow-xs border border-gray-200 overflow-hidden transition-all">

              {/* Header */}
              <div
                className={`p-4 sm:p-5 flex items-center justify-between transition-colors ${
                  activeStep === 2 ? 'bg-[#2874f0] text-white' : 'bg-gray-50 text-gray-800 border-b border-gray-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`w-7 h-7 rounded-md flex items-center justify-center font-bold text-xs sm:text-sm ${
                    activeStep === 2 ? 'bg-white text-[#2874f0]' : activeStep > 2 ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-600'
                  }`}>
                    {activeStep > 2 ? <Check className="w-4 h-4 stroke-[3]" /> : '2'}
                  </span>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold uppercase tracking-wide">
                      Order Summary
                    </h2>
                    {activeStep !== 2 && (
                      <p className="text-xs text-gray-600 mt-0.5">
                        {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} in your cart
                      </p>
                    )}
                  </div>
                </div>

                {activeStep > 2 && (
                  <button
                    onClick={() => setActiveStep(2)}
                    disabled={isProcessing}
                    className="px-3 py-1.5 text-xs font-bold text-[#2874f0] bg-white border border-blue-200 hover:bg-blue-50 rounded-md transition-colors shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    CHANGE
                  </button>
                )}
              </div>

              {/* Step 2 Body (When Active) */}
              {activeStep === 2 && (
                <div className="p-4 sm:p-6 space-y-4">

                  {/* Items List */}
                  <div className="divide-y divide-gray-100">
                    {orderLines.map(({ item, price, quantity, lineTotal }, idx) => {
                      const imageSrc = item?.productImage || item?.images?.[0] || '/placeholder-image.jpg';

                      return (
                        <div key={item?.productId || item?.id || idx} className="py-4 first:pt-0 last:pb-0 flex gap-4 items-center">
                          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-50 border border-gray-200 rounded-lg p-1.5 shrink-0 flex items-center justify-center overflow-hidden">
                            <img
                              src={imageSrc}
                              alt={item?.productName || 'Product'}
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>

                          <div className="flex-1 min-w-0">
                            <h4 className="text-sm sm:text-base font-semibold text-gray-900 truncate">
                              {item?.productName || 'Product Item'}
                            </h4>
                            <p className="text-xs text-gray-500 mt-0.5">
                              Quantity: <span className="font-bold text-gray-800">{quantity}</span>
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-sm sm:text-base font-extrabold text-gray-900">
                                {formatCurrency(lineTotal)}
                              </span>
                              {quantity > 1 && (
                                <span className="text-xs text-gray-500 font-medium">
                                  ({formatCurrency(price)} each)
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0 hidden sm:block">
                            <p className="text-xs font-medium text-emerald-700 flex items-center justify-end gap-1">
                              <Truck className="w-3.5 h-3.5" />
                              Free Delivery
                            </p>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              by {deliveryDateFormatted}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Confirmation note & Continue Button */}
                  <div className="pt-4 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-xs text-gray-500 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      Order confirmation email will be sent to your registered account.
                    </p>

                    <button
                      type="button"
                      onClick={() => setActiveStep(3)}
                      className="w-full sm:w-auto py-3 px-8 bg-[#fb641b] hover:bg-[#e85a14] active:scale-[0.99] text-white font-bold text-sm rounded-lg shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      CONTINUE TO PAYMENT
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ================= STEP 3: PAYMENT OPTIONS ================= */}
            <div className="bg-white rounded-xl shadow-xs border border-gray-200 overflow-hidden transition-all">

              {/* Header */}
              <div
                className={`p-4 sm:p-5 flex items-center justify-between transition-colors ${
                  activeStep === 3 ? 'bg-[#2874f0] text-white' : 'bg-gray-50 text-gray-800'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`w-7 h-7 rounded-md flex items-center justify-center font-bold text-xs sm:text-sm ${
                    activeStep === 3 ? 'bg-white text-[#2874f0]' : 'bg-gray-200 text-gray-600'
                  }`}>
                    3
                  </span>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold uppercase tracking-wide">
                      Payment Options
                    </h2>
                    {activeStep === 3 && (
                      <p className="text-xs text-white/80 mt-0.5">
                        Select a secure payment method to place order
                      </p>
                    )}
                  </div>
                </div>

                <div className={`flex items-center gap-1.5 text-xs font-medium ${activeStep === 3 ? 'text-white/90' : 'text-gray-500'}`}>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Encrypted</span>
                </div>
              </div>

              {/* Step 3 Body (When Active) */}
              {activeStep === 3 && (
                <div className="p-4 sm:p-6 space-y-4">

                  {/* Online payment options (completed in the Razorpay window) */}
                  {ONLINE_METHODS.map((option) => {
                    const isSelected = paymentMethod === option.id;
                    return (
                      <div
                        key={option.id}
                        className={`p-4 rounded-xl border-2 transition-all ${
                          isSelected ? 'border-[#2874f0] bg-blue-50/20' : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="radio"
                            name="paymentMethod"
                            checked={isSelected}
                            disabled={isProcessing}
                            onChange={() => setPaymentMethod(option.id)}
                            className="size-4 text-[#2874f0] focus:ring-[#2874f0]"
                          />
                          <div className="flex-1 flex items-center justify-between gap-2">
                            <span className="font-bold text-gray-900 text-sm sm:text-base flex items-center gap-2">
                              <option.icon className="w-4 h-4 text-[#2874f0]" />
                              {option.title}
                            </span>
                            {option.id === 'upi' && (
                              <div className="flex items-center gap-2">
                                <SiGooglepay className="text-xl text-gray-700" />
                                <SiPhonepe className="text-base text-purple-600" />
                                <SiPaytm className="text-lg text-blue-500" />
                              </div>
                            )}
                            {option.id === 'card' && (
                              <div className="hidden sm:flex items-center gap-1.5 text-xs text-gray-500 font-semibold">
                                <span className="px-1.5 py-0.5 bg-gray-100 rounded text-[10px]">VISA</span>
                                <span className="px-1.5 py-0.5 bg-gray-100 rounded text-[10px]">MasterCard</span>
                                <span className="px-1.5 py-0.5 bg-gray-100 rounded text-[10px]">RuPay</span>
                              </div>
                            )}
                          </div>
                        </label>

                        {isSelected && (
                          <p className="mt-3 pt-3 border-t border-gray-100 pl-7 text-xs text-gray-600 flex items-center gap-1.5">
                            <SiRazorpay className="text-sm text-[#0c2651] shrink-0" />
                            You&apos;ll enter your payment details securely in the Razorpay window after clicking Pay.
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {/* Cash on Delivery (COD) */}
                  <div className={`p-4 rounded-xl border-2 transition-all ${
                    isCod ? 'border-[#2874f0] bg-blue-50/20' : 'border-gray-200 hover:border-gray-300'
                  }`}>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={isCod}
                        disabled={isProcessing}
                        onChange={() => setPaymentMethod('cod')}
                        className="size-4 text-[#2874f0] focus:ring-[#2874f0]"
                      />
                      <div className="flex-1 flex items-center justify-between">
                        <span className="font-bold text-gray-900 text-sm sm:text-base flex items-center gap-2">
                          <Banknote className="w-4 h-4 text-emerald-600" />
                          Cash on Delivery (COD)
                        </span>
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          Pay at Doorstep
                        </span>
                      </div>
                    </label>

                    {isCod && (
                      <div className="mt-4 pt-3 border-t border-gray-100 pl-7 space-y-3">
                        <p className="text-xs text-gray-600">
                          Pay cash or UPI to the delivery courier upon arrival. To confirm your order, please enter the characters shown below.
                        </p>

                        <div className="flex items-center gap-3">
                          <div className="bg-gray-100 border border-gray-300 px-3.5 py-1.5 rounded-md font-mono text-lg font-extrabold tracking-widest select-none text-gray-800">
                            {captchaCode}
                          </div>
                          <button
                            type="button"
                            onClick={refreshCaptcha}
                            className="p-2 text-gray-500 hover:text-gray-800 rounded-md hover:bg-gray-100 transition-colors cursor-pointer"
                            title="Refresh captcha"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                          <input
                            type="text"
                            maxLength={3}
                            placeholder="Enter Code"
                            value={captchaInput}
                            onChange={(e) => setCaptchaInput(e.target.value)}
                            className="w-28 px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm font-mono tracking-widest text-center focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Unpaid order from an earlier attempt in this checkout */}
                  {hasPendingPayment && !isProcessing && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Order <span className="font-mono font-bold">#{checkoutOrder.orderNumber}</span> is waiting for payment.
                        Click retry to complete it, no new order will be created.
                      </span>
                    </div>
                  )}

                  {/* PLACE ORDER BUTTON */}
                  <div className="pt-4 border-t border-gray-200">
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={handlePlaceOrder}
                      className="w-full py-4 rounded-xl bg-[#fb641b] hover:bg-[#e85a14] active:scale-[0.99] text-white font-extrabold text-base sm:text-lg shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                      {isProcessing ? (
                        <>
                          <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          {isCod ? 'PLACING YOUR ORDER...' : processingLabel}
                        </>
                      ) : (
                        <>
                          {isCod ? 'CONFIRM ORDER (CASH ON DELIVERY)' : hasPendingPayment ? `RETRY PAYMENT OF ${formatCurrency(checkoutPayment?.totalAmount ?? totalAmount)}` : `PAY ${formatCurrency(totalAmount)}`}
                          <ArrowRight className="w-5 h-5" />
                        </>
                      )}
                    </button>
                    {!isCod && (
                      <p className="mt-2 text-[11px] text-gray-500 text-center flex items-center justify-center gap-1">
                        <Lock className="w-3 h-3" />
                        Payments are processed securely by Razorpay. We never see or store your card details.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* RIGHT: Order & Price Summary Sidebar */}
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">

            {/* Price Details Card */}
            <div className="bg-white rounded-xl shadow-xs border border-gray-200 p-5 sm:p-6 space-y-4">
              <h3 className="text-base font-bold text-gray-900 uppercase tracking-wider pb-3 border-b border-gray-100">
                Price Details
              </h3>

              <div className="space-y-3 text-xs sm:text-sm text-gray-600">
                <div className="flex justify-between items-center">
                  <span>Price ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})</span>
                  <span className="font-semibold text-gray-900">{formatCurrency(subTotal)}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span>Discount</span>
                  {totalDiscount > 0 ? (
                    <span className="font-bold text-emerald-600">-{formatCurrency(totalDiscount)}</span>
                  ) : (
                    <span className="text-gray-400">₹0.00</span>
                  )}
                </div>

                <div className="flex justify-between items-center">
                  <span>Delivery Charges</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-400 line-through text-xs">₹70.00</span>
                    <span className="font-bold text-emerald-600 uppercase">FREE</span>
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <span>Packaging & Handling</span>
                  <span className="font-bold text-emerald-600 uppercase">FREE</span>
                </div>

                {tax > 0 && (
                  <div className="flex justify-between items-center">
                    <span>Estimated Tax (GST)</span>
                    <span className="font-semibold text-gray-900">{formatCurrency(tax)}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-gray-200 flex justify-between items-baseline">
                  <span className="text-sm sm:text-base font-bold text-gray-900">Total Payable</span>
                  <span className="text-xl sm:text-2xl font-extrabold text-[#2874f0]">
                    {formatCurrency(totalAmount)}
                  </span>
                </div>
              </div>

              {/* Total Savings Callout */}
              {totalDiscount > 0 && (
                <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold text-center border border-emerald-200">
                  You will save {formatCurrency(totalDiscount)} on this order! 🎉
                </div>
              )}
            </div>

            {/* Coupons Card */}
            <div className="bg-white rounded-xl shadow-xs border border-gray-200 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
                <Tag className="w-4 h-4 text-[#2874f0]" />
                Have a Coupon Code?
              </div>

              {appliedCoupon ? (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="font-mono font-extrabold text-blue-800 text-xs">
                      {appliedCoupon.code}
                    </span>
                    <p className="text-[11px] text-gray-600 mt-0.5">
                      {appliedCoupon.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    disabled={isProcessing}
                    className="text-xs font-bold text-red-600 hover:text-red-700 cursor-pointer disabled:opacity-50"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. QUICK50"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    className="flex-1 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-xs uppercase font-mono tracking-wider focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isProcessing}
                    className="px-4 py-2 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    APPLY
                  </button>
                </form>
              )}
            </div>

            {/* Trust Assurances */}
            <div className="p-4 bg-gray-100/60 rounded-xl border border-gray-200 space-y-3 text-xs text-gray-600">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>100% Original Products Guaranteed</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Free Express Contactless Delivery</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Safe and Secure Payments With 256-Bit SSL</span>
              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
