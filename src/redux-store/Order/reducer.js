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

const initialState = {
  orders: [],
  orderDetails: null,
  isLoading: false,
  isDetailsLoading: false,
  cancellingOrderId: null,
  error: null,
  detailsError: null
};

export const OrderReducer = (state = initialState, action) => {
  switch (action.type) {
    case GET_ORDER_REQUEST:
      return { ...state, isLoading: true, error: null };

    case GET_ORDER_SUCCESS:
      return { ...state, isLoading: false, orders: action.payload };

    case GET_ORDER_FAILURE:
      return { ...state, isLoading: false, error: action.payload };

    case GET_ORDER_DETAILS_REQUEST:
      return { ...state, isDetailsLoading: true, detailsError: null };

    case GET_ORDER_DETAILS_SUCCESS:
      return { ...state, isDetailsLoading: false, orderDetails: action.payload };

    case GET_ORDER_DETAILS_FAILURE:
      return { ...state, isDetailsLoading: false, orderDetails: null, detailsError: action.payload };

    case CANCEL_ORDER_REQUEST:
      return { ...state, cancellingOrderId: action.payload };

    case CANCEL_ORDER_SUCCESS: {
      const cancelled = action.payload;
      return {
        ...state,
        cancellingOrderId: null,
        orders: state.orders.map((o) => (o.id === cancelled?.id ? cancelled : o)),
        orderDetails: state.orderDetails?.id === cancelled?.id ? cancelled : state.orderDetails
      };
    }

    case CANCEL_ORDER_FAILURE:
      return { ...state, cancellingOrderId: null };

    default:
      return state;
  }
};
