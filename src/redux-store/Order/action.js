import { toast } from "react-toastify";
import {
  CANCEL_ORDER_FAILURE,
  CANCEL_ORDER_REQUEST,
  CANCEL_ORDER_SUCCESS,
  GET_ORDER_DETAILS_FAILURE,
  GET_ORDER_DETAILS_REQUEST,
  GET_ORDER_DETAILS_SUCCESS,
  GET_ORDER_FAILURE,
  GET_ORDER_REQUEST,
  GET_ORDER_SUCCESS
} from "./actiontype";
import axios from "axios";
import Cookies from "js-cookie";
import { getApiErrorMessage, normalizeOrder } from "./orderUtils";

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

// Helper to get auth headers
const getAuthHeaders = (token) => {
  const authToken = token || Cookies.get("usertoken");
  return authToken ? { Authorization: `Bearer ${authToken}` } : {};
};

// Orders of the logged-in user, newest first
export const getOrderRequest = (data = {}) => async (dispatch) => {
  dispatch({ type: GET_ORDER_REQUEST });
  try {
    const response = await axios.get(`${backendUrl}/order/user`, {
      headers: getAuthHeaders(data?.usertoken)
    });

    const orders = (Array.isArray(response.data) ? response.data : []).map(normalizeOrder);
    dispatch({ type: GET_ORDER_SUCCESS, payload: orders });
    return { success: true, data: orders };
  } catch (error) {
    const errorMsg = getApiErrorMessage(error, "Failed to fetch orders");
    dispatch({ type: GET_ORDER_FAILURE, payload: errorMsg });
    return { success: false, error: errorMsg };
  }
};

export const getOrderDetailsByOrderId = (data) => async (dispatch) => {
  dispatch({ type: GET_ORDER_DETAILS_REQUEST });
  const orderId = typeof data === 'object' ? (data?.orderId || data?.id) : data;
  try {
    const response = await axios.get(`${backendUrl}/order/${orderId}`, {
      headers: getAuthHeaders(data?.usertoken)
    });

    const order = normalizeOrder(response.data);
    dispatch({ type: GET_ORDER_DETAILS_SUCCESS, payload: order });
    return { success: true, data: order };
  } catch (error) {
    const errorMsg = getApiErrorMessage(error, "Failed to fetch order details");
    dispatch({ type: GET_ORDER_DETAILS_FAILURE, payload: errorMsg });
    return { success: false, error: errorMsg };
  }
};

// Pass silent: true to skip toasts (used when checkout replaces an unpaid order)
export const cancelOrderRequest = (data) => async (dispatch) => {
  const orderId = typeof data === 'object' ? (data?.orderId || data?.id) : data;
  const silent = Boolean(data?.silent);
  dispatch({ type: CANCEL_ORDER_REQUEST, payload: orderId });
  try {
    const response = await axios.post(`${backendUrl}/order/${orderId}/cancel`, null, {
      headers: getAuthHeaders(data?.usertoken),
      params: data?.remarks ? { remarks: data.remarks } : undefined
    });

    const order = normalizeOrder(response.data);
    dispatch({ type: CANCEL_ORDER_SUCCESS, payload: order });
    if (!silent) {
      toast.success(`Order #${order?.orderNumber || orderId} cancelled successfully`);
    }
    return { success: true, data: order };
  } catch (error) {
    const errorMsg = getApiErrorMessage(error, "Failed to cancel order");
    dispatch({ type: CANCEL_ORDER_FAILURE, payload: errorMsg });
    if (!silent) {
      toast.error(errorMsg);
    }
    return { success: false, error: errorMsg };
  }
};

export const getOrderDetailsByUserId = (data) => async (dispatch) => {
  return dispatch(getOrderRequest(data));
};

export const getOrderDetailsRequest1 = (data) => async (dispatch) => {
  return dispatch(getOrderRequest(data));
};
