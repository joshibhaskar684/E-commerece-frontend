import axios from "axios";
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

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

// The backend has no saved-address API: addresses are kept per user in this browser,
// and merged with the address snapshots of the user's previous orders.

const getStorageKey = (token) => {
    try {
        const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        return `saved_addresses_${payload.userId ?? payload.sub}`;
    } catch {
        return "saved_addresses_guest";
    }
};

const readStoredAddresses = (token) => {
    try {
        const raw = localStorage.getItem(getStorageKey(token));
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const writeStoredAddresses = (token, addresses) => {
    try {
        localStorage.setItem(getStorageKey(token), JSON.stringify(addresses));
    } catch {
        // Storage unavailable (private mode / blocked): addresses still live in redux for this session
    }
};

const addressKey = (a) =>
    [a.phoneNumber, a.pincode, a.houseNumber, a.street]
        .map((v) => (v || "").toString().trim().toLowerCase())
        .join("|");

// Default address first
const sortAddresses = (addresses) =>
    [...addresses].sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));

const fetchPastOrderAddresses = async (token) => {
    try {
        const response = await axios.get(`${backendUrl}/order/user`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        const orders = Array.isArray(response.data) ? response.data : [];
        return orders
            .map((o) => o?.addressSnapshot)
            .filter((s) => s && s.fullName && s.phoneNumber && s.pincode);
    } catch {
        return [];
    }
};

export const GetAddresses = (data) => async (dispatch) => {
    const token = data?.usertoken;
    if (!token) {
        dispatch({ type: GET_USER_ADDRESS_FAILURE, payload: "User not authenticated" });
        return { success: false, error: "User not authenticated" };
    }

    dispatch({ type: GET_USER_ADDRESS_REQUEST });

    const stored = readStoredAddresses(token);
    const known = new Set(stored.map(addressKey));
    const fromOrders = (await fetchPastOrderAddresses(token))
        .filter((s) => {
            const key = addressKey(s);
            if (known.has(key)) return false;
            known.add(key);
            return true;
        })
        .map((s, idx) => ({
            id: `addr-order-${Date.now()}-${idx}`,
            fullName: s.fullName,
            phoneNumber: s.phoneNumber,
            alternatePhoneNumber: s.alternatePhoneNumber || "",
            houseNumber: s.houseNumber || "",
            street: s.street || "",
            landmark: s.landmark || "",
            city: s.city || "",
            district: s.district || "",
            state: s.state || "",
            country: s.country || "India",
            pincode: s.pincode,
            addressType: s.addressType || "HOME",
            isDefault: false
        }));

    let addresses = [...stored, ...fromOrders];
    if (addresses.length > 0 && !addresses.some((a) => a.isDefault)) {
        addresses = addresses.map((a, idx) => ({ ...a, isDefault: idx === 0 }));
    }
    addresses = sortAddresses(addresses);

    if (fromOrders.length > 0) {
        writeStoredAddresses(token, addresses);
    }

    dispatch({ type: GET_USER_ADDRESS_SUCCESS, payload: addresses });
    return { success: true, data: addresses };
};

export const AddAddress = (data) => async (dispatch) => {
    const token = data?.usertoken;
    const input = data?.address || {};
    dispatch({ type: ADD_USER_ADDRESS_REQUEST });

    const required = ["fullName", "phoneNumber", "pincode", "houseNumber", "street", "city", "state"];
    const missing = required.filter((field) => !String(input[field] || "").trim());
    if (!token || missing.length > 0) {
        const errorMsg = !token ? "Please log in first" : "Please fill all required address fields";
        dispatch({ type: ADD_USER_ADDRESS_FAILURE, payload: errorMsg });
        return { success: false, error: errorMsg };
    }
    if (!/^\d{10}$/.test(input.phoneNumber)) {
        const errorMsg = "Please enter a valid 10-digit mobile number";
        dispatch({ type: ADD_USER_ADDRESS_FAILURE, payload: errorMsg });
        return { success: false, error: errorMsg };
    }
    if (!/^\d{6}$/.test(input.pincode)) {
        const errorMsg = "Please enter a valid 6-digit pincode";
        dispatch({ type: ADD_USER_ADDRESS_FAILURE, payload: errorMsg });
        return { success: false, error: errorMsg };
    }

    const existing = readStoredAddresses(token);
    const makeDefault = existing.length === 0 || Boolean(input.isDefault);
    const address = {
        id: `addr-${Date.now()}`,
        fullName: input.fullName.trim(),
        phoneNumber: input.phoneNumber.trim(),
        alternatePhoneNumber: (input.alternatePhoneNumber || "").trim(),
        houseNumber: input.houseNumber.trim(),
        street: input.street.trim(),
        landmark: (input.landmark || "").trim(),
        city: input.city.trim(),
        district: (input.district || "").trim(),
        state: input.state,
        country: input.country || "India",
        pincode: input.pincode.trim(),
        addressType: input.addressType || "HOME",
        isDefault: makeDefault
    };

    const updated = sortAddresses([
        address,
        ...existing.map((a) => (makeDefault ? { ...a, isDefault: false } : a))
    ]);
    writeStoredAddresses(token, updated);

    dispatch({ type: ADD_USER_ADDRESS_SUCCESS, payload: updated });
    return { success: true, data: address };
};

export const RemoveAddress = (data) => async (dispatch) => {
    const token = data?.usertoken;
    if (!token) {
        dispatch({ type: REMOVE_USER_ADDRESS_FAILURE, payload: "Please log in first" });
        return { success: false, error: "Please log in first" };
    }

    dispatch({ type: REMOVE_USER_ADDRESS_REQUEST });
    let updated = readStoredAddresses(token).filter((a) => a.id !== data?.addressId);
    if (updated.length > 0 && !updated.some((a) => a.isDefault)) {
        updated = updated.map((a, idx) => ({ ...a, isDefault: idx === 0 }));
    }
    writeStoredAddresses(token, updated);

    dispatch({ type: REMOVE_USER_ADDRESS_SUCCESS, payload: updated });
    return { success: true, data: updated };
};

// Maps a saved address to the backend OrderAddressSnapshotDTO
export const toOrderAddressSnapshot = (address) => ({
    fullName: address.fullName,
    phoneNumber: address.phoneNumber,
    alternatePhoneNumber: address.alternatePhoneNumber || null,
    houseNumber: address.houseNumber,
    street: address.street,
    landmark: address.landmark || null,
    city: address.city,
    district: address.district || null,
    state: address.state,
    country: address.country || "India",
    pincode: address.pincode,
    addressType: address.addressType || "HOME",
    fullAddress: [
        address.houseNumber,
        address.street,
        address.landmark,
        address.city,
        address.state,
        address.pincode
    ].filter(Boolean).join(", ")
});
