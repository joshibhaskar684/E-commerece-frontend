import { toast } from "react-toastify";
import {
    GET_WISHLIST_SUCCESS,
    ADD_TO_WISHLIST_SUCCESS,
    ADD_TO_WISHLIST_FAILURE,
    REMOVE_FROM_WISHLIST_SUCCESS
} from "./actiontype";

// The backend has no wishlist API: saved products are kept per user in this browser,
// the same way saved addresses are.

const getStorageKey = (token) => {
    try {
        const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        return `wishlist_${payload.userId ?? payload.sub}`;
    } catch {
        return "wishlist_guest";
    }
};

const readWishlist = (token) => {
    try {
        const raw = localStorage.getItem(getStorageKey(token));
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const writeWishlist = (token, items) => {
    try {
        localStorage.setItem(getStorageKey(token), JSON.stringify(items));
    } catch {
        // Storage unavailable (private mode / blocked): the list still lives in redux for this session
    }
};

export const GetWishlist = (data) => async (dispatch) => {
    const token = data?.usertoken;
    const items = token ? readWishlist(token) : [];
    dispatch({ type: GET_WISHLIST_SUCCESS, payload: items });
    return { success: true, data: items };
};

// Saves a product snapshot (name, image, prices) so the page can render without refetching
export const AddToWishlist = (data) => async (dispatch) => {
    const token = data?.usertoken;
    const product = data?.product;
    if (!token) {
        const errorMsg = "Please login first to save items to your wishlist";
        toast.error(errorMsg);
        dispatch({ type: ADD_TO_WISHLIST_FAILURE, payload: errorMsg });
        return { success: false, error: errorMsg };
    }

    const productId = String(product?.id || product?._id || "");
    if (!productId) {
        dispatch({ type: ADD_TO_WISHLIST_FAILURE, payload: "Invalid product" });
        return { success: false, error: "Invalid product" };
    }

    const existing = readWishlist(token).filter((item) => item.productId !== productId);
    const item = {
        productId,
        name: product?.name || "Product",
        brand: product?.brand || "",
        image: product?.images?.[0] || product?.image || "",
        price: Number(product?.price) || 0,
        originalPrice: Number(product?.originalPrice) || 0,
        addedAt: new Date().toISOString()
    };
    const updated = [item, ...existing];
    writeWishlist(token, updated);

    dispatch({ type: ADD_TO_WISHLIST_SUCCESS, payload: updated });
    toast.success("Saved to your wishlist");
    return { success: true, data: updated };
};

export const RemoveFromWishlist = (data) => async (dispatch) => {
    const token = data?.usertoken;
    const productId = String(data?.productId || "");
    const updated = token ? readWishlist(token).filter((item) => item.productId !== productId) : [];
    if (token) writeWishlist(token, updated);

    dispatch({ type: REMOVE_FROM_WISHLIST_SUCCESS, payload: updated });
    if (!data?.silent) {
        toast.info("Removed from your wishlist");
    }
    return { success: true, data: updated };
};
