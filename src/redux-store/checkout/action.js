import axios from "axios";
import { toast } from "react-toastify";
import {
  CHECKOUT_CREATE_ORDER_REQUEST,
  CHECKOUT_CREATE_ORDER_SUCCESS,
  CHECKOUT_CREATE_ORDER_FAILURE,
  CREATE_PAYMENT_REQUEST,
  CREATE_PAYMENT_SUCCESS,
  CREATE_PAYMENT_FAILURE,
  VERIFY_PAYMENT_REQUEST,
  VERIFY_PAYMENT_SUCCESS,
  VERIFY_PAYMENT_FAILURE,
  POLL_PAYMENT_STATUS_SUCCESS,
  CHECKOUT_ORDER_REFRESHED,
  RESET_CHECKOUT,
} from "./actiontype";
import { getApiErrorMessage } from "../Order/orderUtils";

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

const authHeaders = (token) => ({
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json",
});

// Re-reads the order so checkout sees the status the backend set (e.g. CONFIRMED after payment)
const refreshCheckoutOrder = async (dispatch, token, orderId) => {
  try {
    const response = await axios.get(`${backendUrl}/order/${orderId}`, {
      headers: authHeaders(token),
    });
    dispatch({ type: CHECKOUT_ORDER_REFRESHED, payload: response.data });
    return response.data;
  } catch {
    return null;
  }
};

// Creates the order in the backend (status PLACED, payment PENDING).
// orderKey identifies the cart/address/coupon it was built from so checkout can reuse it on retry.
export const CreateCheckoutOrder = ({ usertoken, order, orderKey }) => async (dispatch) => {
  dispatch({ type: CHECKOUT_CREATE_ORDER_REQUEST });
  try {
    const response = await axios.post(`${backendUrl}/order`, order, {
      headers: authHeaders(usertoken),
    });
    dispatch({ type: CHECKOUT_CREATE_ORDER_SUCCESS, payload: { order: response.data, orderKey } });
    return { success: true, data: response.data };
  } catch (error) {
    const errorMsg = getApiErrorMessage(error, "Could not create your order. Please try again.");
    dispatch({ type: CHECKOUT_CREATE_ORDER_FAILURE, payload: errorMsg });
    toast.error(errorMsg);
    return { success: false, error: errorMsg };
  }
};

// Creates the Razorpay order for a backend order. Call it once per order:
// the backend stores one payment per order, so retries must reuse the returned payment.
export const InitiatePayment = ({ usertoken, orderId, paymentMethod }) => async (dispatch) => {
  dispatch({ type: CREATE_PAYMENT_REQUEST });
  try {
    const response = await axios.post(
      `${backendUrl}/payment/initiate`,
      { orderId, paymentMethod, currency: "INR" },
      { headers: authHeaders(usertoken) }
    );
    dispatch({ type: CREATE_PAYMENT_SUCCESS, payload: response.data });
    return { success: true, data: response.data };
  } catch (error) {
    const errorMsg = getApiErrorMessage(error, "Could not start the payment. Please try again.");
    dispatch({ type: CREATE_PAYMENT_FAILURE, payload: errorMsg });
    toast.error(errorMsg);
    return { success: false, error: errorMsg };
  }
};

// Sends the Razorpay checkout response to the backend for signature verification.
// On success the backend marks the payment SUCCESS, confirms the order and removes the items from the cart.
export const VerifyPayment = ({
  usertoken,
  orderId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  paymentMethod,
}) => async (dispatch) => {
  dispatch({ type: VERIFY_PAYMENT_REQUEST });
  try {
    const response = await axios.post(
      `${backendUrl}/payment/verify`,
      { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature, paymentMethod },
      { headers: authHeaders(usertoken) }
    );
    dispatch({ type: VERIFY_PAYMENT_SUCCESS, payload: response.data });
    await refreshCheckoutOrder(dispatch, usertoken, orderId);
    return { success: true, data: response.data };
  } catch (error) {
    const errorMsg = getApiErrorMessage(error, "We could not verify your payment.");
    dispatch({ type: VERIFY_PAYMENT_FAILURE, payload: errorMsg });
    return { success: false, error: errorMsg };
  }
};

// Asks the backend for the latest payment status (it re-checks Razorpay when still pending)
export const PollPaymentStatus = ({ usertoken, orderId }) => async (dispatch) => {
  try {
    const response = await axios.get(`${backendUrl}/payment/poll/${orderId}`, {
      headers: authHeaders(usertoken),
    });
    dispatch({ type: POLL_PAYMENT_STATUS_SUCCESS, payload: response.data });
    if (response.data?.paymentStatus === "SUCCESS") {
      await refreshCheckoutOrder(dispatch, usertoken, orderId);
    }
    return { success: true, data: response.data };
  } catch (error) {
    return { success: false, error: getApiErrorMessage(error, "Could not fetch payment status") };
  }
};

export const ResetCheckout = () => ({ type: RESET_CHECKOUT });
