// Helpers that turn the backend OrderResponseDTO into the shape the order pages render

export const PAYMENT_METHOD_LABELS = {
  UPI: "UPI",
  CREDIT_CARD: "Card",
  DEBIT_CARD: "Debit Card",
  NET_BANKING: "Net Banking",
  WALLET: "Wallet",
  COD: "Cash on Delivery",
  EMI: "EMI",
};

export const PAYMENT_STATUS_LABELS = {
  CREATED: "Payment pending",
  INITIATED: "Payment pending",
  PENDING: "Payment pending",
  PROCESSING: "Payment processing",
  SUCCESS: "Paid",
  FAILED: "Payment failed",
  CANCELLED: "Payment cancelled",
  EXPIRED: "Payment expired",
  REFUND_PENDING: "Refund pending",
  PARTIALLY_REFUNDED: "Partially refunded",
  REFUNDED: "Refunded",
};

export const ORDER_STATUS_LABELS = {
  PLACED: "Placed",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  PACKED: "Packed",
  SHIPPED: "Shipped",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RETURN_REQUESTED: "Return requested",
  RETURN_APPROVED: "Return approved",
  RETURNED: "Returned",
};

// Forward delivery flow, used to work out which tracking steps are done
export const ORDER_STATUS_FLOW = [
  "PLACED",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

// Statuses in which the customer may still cancel (before the parcel ships)
export const CANCELLABLE_STATUSES = ["PLACED", "CONFIRMED", "PROCESSING", "PACKED"];

const ESTIMATED_DELIVERY_DAYS = 3;

const formatDate = (date) =>
  date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export const getOrderStatusRank = (status) => ORDER_STATUS_FLOW.indexOf(status);

export const normalizeOrder = (order) => {
  if (!order) return null;

  const address = order.addressSnapshot || {};
  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  const deliveredEntry = history.find((h) => h?.newStatus === "DELIVERED");
  const createdAt = order.createdAt ? new Date(order.createdAt) : null;
  const expectedDate =
    createdAt && !Number.isNaN(createdAt.getTime())
      ? new Date(createdAt.getTime() + ESTIMATED_DELIVERY_DAYS * 24 * 60 * 60 * 1000)
      : null;

  const isCod = order.paymentMethod === "COD";
  const isPaid = order.paymentStatus === "SUCCESS";

  const items = (order.items || []).map((item) => {
    const price = Number(item?.price) || 0;
    const quantity = item?.quantity || 1;
    return {
      ...item,
      productImage: item?.productImages?.[0] || "",
      lineTotal: item?.subtotal != null ? Number(item.subtotal) : price * quantity,
    };
  });

  return {
    ...order,
    status: order.orderStatus,
    statusLabel: ORDER_STATUS_LABELS[order.orderStatus] || order.orderStatus,
    isCod,
    isPaid,
    // Online order that was created but never paid for
    awaitingPayment: !isCod && !isPaid && order.orderStatus === "PLACED",
    canCancel: CANCELLABLE_STATUSES.includes(order.orderStatus),
    paymentMethodLabel: PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod || "—",
    paymentStatusLabel: isCod && !isPaid
      ? "Pay on delivery"
      : PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus || "—",
    shippingAddress: {
      fullName: address.fullName || "",
      mobile: address.phoneNumber || "",
      street: [address.houseNumber, address.street, address.landmark].filter(Boolean).join(", "),
      city: address.city || "",
      state: address.state || "",
      pincode: address.pincode || "",
      addressType: address.addressType || "",
    },
    items,
    summary: {
      subTotal: Number(order.totalAmount) || 0,
      discount: Number(order.discountAmount) || 0,
      deliveryFee: Number(order.shippingCharge) || 0,
      tax: Number(order.taxAmount) || 0,
      totalAmount: Number(order.finalAmount ?? order.totalAmount) || 0,
      currency: "INR",
    },
    expectedDelivery: expectedDate ? formatDate(expectedDate) : null,
    deliveredDate: deliveredEntry?.changedAt ? formatDate(new Date(deliveredEntry.changedAt)) : null,
  };
};

// Pulls a readable message out of an axios error from the order/payment APIs
export const getApiErrorMessage = (error, fallback) => {
  const status = error?.response?.status;
  if (status === 401 || status === 403) {
    return "Your session has expired. Please log in again.";
  }
  const message = error?.response?.data?.message;
  if (message && typeof message === "string") return message;
  if (error?.message === "Network Error") {
    return "Network error. Please check your internet connection.";
  }
  return fallback;
};
