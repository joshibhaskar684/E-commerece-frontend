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

const initialState = {
  order: null,          // OrderResponseDTO of the order being checked out
  orderKey: null,       // cart/address/coupon signature the order was created from
  payment: null,        // PaymentResponseDTO (Razorpay order id, key, amount, status)
  paymentUpdate: null,  // last PaymentStatusUpdateDTO from polling
  isCreatingOrder: false,
  isInitiatingPayment: false,
  isVerifyingPayment: false,
  error: null,
};

export default function CheckOutReducer(state = initialState, action) {
  switch (action.type) {
    case CHECKOUT_CREATE_ORDER_REQUEST:
      return { ...state, isCreatingOrder: true, error: null };

    case CHECKOUT_CREATE_ORDER_SUCCESS:
      return {
        ...state,
        isCreatingOrder: false,
        order: action.payload.order,
        orderKey: action.payload.orderKey,
        payment: null,
        paymentUpdate: null,
      };

    case CREATE_PAYMENT_REQUEST:
      return { ...state, isInitiatingPayment: true, error: null };

    case CREATE_PAYMENT_SUCCESS:
      return { ...state, isInitiatingPayment: false, payment: action.payload };

    case VERIFY_PAYMENT_REQUEST:
      return { ...state, isVerifyingPayment: true, error: null };

    case VERIFY_PAYMENT_SUCCESS:
      return { ...state, isVerifyingPayment: false, payment: action.payload };

    case POLL_PAYMENT_STATUS_SUCCESS:
      return {
        ...state,
        paymentUpdate: action.payload,
        payment: state.payment
          ? { ...state.payment, paymentStatus: action.payload?.paymentStatus }
          : state.payment,
      };

    case CHECKOUT_ORDER_REFRESHED:
      return { ...state, order: action.payload };

    case CHECKOUT_CREATE_ORDER_FAILURE:
      return { ...state, isCreatingOrder: false, error: action.payload };

    case CREATE_PAYMENT_FAILURE:
      return { ...state, isInitiatingPayment: false, error: action.payload };

    case VERIFY_PAYMENT_FAILURE:
      return { ...state, isVerifyingPayment: false, error: action.payload };

    case RESET_CHECKOUT:
      return initialState;

    default:
      return state;
  }
}
