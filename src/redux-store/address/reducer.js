import {
    GET_USER_ADDRESS_REQUEST,
    GET_USER_ADDRESS_SUCCESS,
    GET_USER_ADDRESS_FAILURE,
    ADD_USER_ADDRESS_REQUEST,
    ADD_USER_ADDRESS_SUCCESS,
    ADD_USER_ADDRESS_FAILURE,
    REMOVE_USER_ADDRESS_REQUEST,
    REMOVE_USER_ADDRESS_SUCCESS,
    REMOVE_USER_ADDRESS_FAILURE
} from "./actiontype";

const initialState = {
    addresses: [],
    isLoading: false,
    isSaving: false,
    error: null
};

export const AddressReducer = (state = initialState, action) => {
    switch (action.type) {
        case GET_USER_ADDRESS_REQUEST:
            return { ...state, isLoading: true, error: null };

        case ADD_USER_ADDRESS_REQUEST:
        case REMOVE_USER_ADDRESS_REQUEST:
            return { ...state, isSaving: true, error: null };

        case GET_USER_ADDRESS_SUCCESS:
            return { ...state, isLoading: false, addresses: action.payload };

        case ADD_USER_ADDRESS_SUCCESS:
        case REMOVE_USER_ADDRESS_SUCCESS:
            return { ...state, isSaving: false, addresses: action.payload };

        case GET_USER_ADDRESS_FAILURE:
            return { ...state, isLoading: false, error: action.payload };

        case ADD_USER_ADDRESS_FAILURE:
        case REMOVE_USER_ADDRESS_FAILURE:
            return { ...state, isSaving: false, error: action.payload };

        default:
            return state;
    }
};
