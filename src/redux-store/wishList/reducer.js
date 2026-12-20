import {
    GET_WISHLIST_SUCCESS,
    ADD_TO_WISHLIST_SUCCESS,
    ADD_TO_WISHLIST_FAILURE,
    REMOVE_FROM_WISHLIST_SUCCESS
} from "./actiontype";

const initialState = {
    items: [],
    isLoaded: false,
    error: null
};

export const WishlistReducer = (state = initialState, action) => {
    switch (action.type) {
        case GET_WISHLIST_SUCCESS:
        case ADD_TO_WISHLIST_SUCCESS:
        case REMOVE_FROM_WISHLIST_SUCCESS:
            return { ...state, items: action.payload, isLoaded: true, error: null };

        case ADD_TO_WISHLIST_FAILURE:
            return { ...state, error: action.payload };

        default:
            return state;
    }
};
