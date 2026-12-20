import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { CartReducer } from "./cart/reducer";
import { OrderReducer } from "./Order/reducer";
import { CategoriesReducer } from "./Categories/reducer";
import { ProductReducer } from "./products/reducer";
import UserReducer from "./user/reducer";
import CheckOutReducer from "./checkout/reducer";
import { AddressReducer } from "./address/reducer";
import { WishlistReducer } from "./wishList/reducer";

const rootReducer = combineReducers({
  UserReducer: UserReducer,
  CategoriesReducer: CategoriesReducer,
  ProductReducer: ProductReducer,
  CartReducer: CartReducer,
  OrderReducer: OrderReducer,
  CheckOutReducer: CheckOutReducer,
  AddressReducer: AddressReducer,
  WishlistReducer: WishlistReducer,
});

export const store = configureStore({
  reducer: rootReducer,
});
