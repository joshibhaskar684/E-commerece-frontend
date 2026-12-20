"use client";

import { getProductDetailsById } from "@/redux-store/products/action";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  Headphones,
  RotateCcw,
  Banknote,
  Star,
  Store,
  Truck,
  ShoppingCart,
  Zap,
  Tag,
  Minus,
  Plus,
  ShoppingBag,
  X,
  CheckCircle2,
  ChevronRight,
  SearchX,
  Trash2,
  Heart
} from "lucide-react";

import { useDispatch, useSelector } from "react-redux";
import { useParams, useRouter } from "next/navigation";
import ProductSkeleton from "@/components/Products/Skleton/ProductdetailsSkelton";
import { 
  AddToCartRequest, 
  UpdateCartItemRequest, 
  RemoveCartItemRequest, 
  GetCartRequest 
} from "@/redux-store/cart/action";
import { GetWishlist, AddToWishlist, RemoveFromWishlist } from "@/redux-store/wishList/action";
import Cookies from "js-cookie";
import { toast } from "react-toastify";

const formatPrice = (value) =>
  `₹${(Number(value) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

// Shared styles, matching the cart and checkout pages
const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full bg-yellow-400 hover:bg-yellow-500 active:scale-[0.99] text-black font-semibold shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500/50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";
const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full border border-gray-200 dark:border-gray-800 font-medium hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";

export default function ProductDetailsClient() {
  const params = useParams();
  const id = params.productid;

  const dispatch = useDispatch();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isBuyingNow, setIsBuyingNow] = useState(false);
  const [isUpdatingCart, setIsUpdatingCart] = useState(false);
  const [showCartModal, setShowCartModal] = useState(false);
  const [activeImage, setActiveImage] = useState(0);

  const product = useSelector(
    (state) => state.ProductReducer.productdata
  );
  const cartData = useSelector(
    (state) => state?.CartReducer?.cartdata
  );
  const wishlistItems = useSelector((state) => state?.WishlistReducer?.items);

  // Fetch cart and wishlist on mount if user is authenticated
  useEffect(() => {
    const token = Cookies.get("usertoken");
    if (token) {
      dispatch(GetCartRequest({ usertoken: token }));
      dispatch(GetWishlist({ usertoken: token }));
    }
  }, [dispatch]);

  // Extract cart status for current product
  const cartItems = cartData?.items || (Array.isArray(cartData) ? cartData : []);
  const currentProductId = product?.id || product?._id || id;
  const isWishlisted = (wishlistItems || []).some((item) => item.productId === String(currentProductId));

  const toggleWishlist = () => {
    const token = Cookies.get("usertoken");
    if (isWishlisted) {
      dispatch(RemoveFromWishlist({ usertoken: token, productId: currentProductId }));
    } else {
      dispatch(AddToWishlist({ usertoken: token, product }));
    }
  };
  const cartItem = cartItems.find((item) => {
    const pId = item?.productId || item?.id || item?._id;
    return pId && currentProductId && String(pId) === String(currentProductId);
  });
  const isInCart = Boolean(cartItem && cartItem.quantity > 0);
  const cartQuantity = cartItem?.quantity || 0;
  const totalCartCount = cartItems.reduce((acc, item) => acc + (item?.quantity || 1), 0);

  const fetchProductdetails = async () => {
    setLoading(true);

    try {
      await dispatch(getProductDetailsById({ id }));
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };

  const addToCart = async (productToCart) => {
    const item = productToCart || product;
    if (!item) return;

    if (!item.quantity || item.quantity <= 0) {
      toast.warn("This product is currently out of stock.");
      return;
    }

    const token = Cookies.get("usertoken");
    if (!token) {
      toast.error("Please login first to add items to your cart");
      return;
    }

    setIsAddingToCart(true);
    try {
      const res = await dispatch(
        AddToCartRequest({
          productId: item.id || item._id || id,
          quantity: 1,
          productName: item.name,
          productImage: item.images?.[0] || "",
          price: item.price,
          usertoken: token,
        })
      );
      if (res?.success) {
        setShowCartModal(true);
      }
    } catch (error) {
      console.error("Error adding to cart:", error);
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handleUpdateQuantity = async (changeType) => {
    const token = Cookies.get("usertoken");
    if (!token) {
      toast.error("Please login first to update cart");
      return;
    }

    if (changeType === 'inc') {
      if (product?.quantity && cartQuantity >= product.quantity) {
        toast.warn(`Cannot add more. Only ${product.quantity} items available in stock.`);
        return;
      }
      setIsUpdatingCart(true);
      try {
        await dispatch(
          UpdateCartItemRequest({
            productId: currentProductId,
            quantity: cartQuantity + 1,
            usertoken: token,
          })
        );
      } finally {
        setIsUpdatingCart(false);
      }
    } else {
      setIsUpdatingCart(true);
      try {
        if (cartQuantity <= 1) {
          await dispatch(
            RemoveCartItemRequest({
              productId: currentProductId,
              usertoken: token,
            })
          );
        } else {
          await dispatch(
            UpdateCartItemRequest({
              productId: currentProductId,
              quantity: cartQuantity - 1,
              usertoken: token,
            })
          );
        }
      } finally {
        setIsUpdatingCart(false);
      }
    }
  };

  const BuyNow = async () => {
    const item = product;
    if (!item) return;

    if (!item.quantity || item.quantity <= 0) {
      toast.warn("This product is currently out of stock.");
      return;
    }

    const token = Cookies.get("usertoken");
    if (!token) {
      toast.error("Please login first to proceed with purchase");
      return;
    }

    setIsBuyingNow(true);
    try {
      const result = await dispatch(
        AddToCartRequest({
          productId: item.id || item._id || id,
          quantity: 1,
          productName: item.name,
          productImage: item.images?.[0] || "",
          price: item.price,
          usertoken: token,
        })
      );

      if (result?.success) {
        router.push("/account/cart");
      }
    } catch (error) {
      console.error("Error during buy now:", error);
    } finally {
      setIsBuyingNow(false);
    }
  };

  useEffect(() => {
    fetchProductdetails();
  }, [id]);

  /* =========================
      LOADING SKELETON
  ========================== */

  if (loading) {
    return <ProductSkeleton />;
  }

  /* =========================
      NO PRODUCT FOUND
  ========================== */

  if (!product || !product?.id) {
    return (
      <div className="min-h-[70vh] bg-background text-foreground flex flex-col items-center justify-center px-4 py-16 text-center">
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-gray-50 dark:bg-gray-800/30 ring-8 ring-gray-50/50 dark:ring-gray-800/10">
          <SearchX className="h-12 w-12 text-gray-300 dark:text-gray-600" strokeWidth={1.5} />
        </div>
        <h2 className="mb-2 text-2xl sm:text-3xl font-bold tracking-tight">Product not found</h2>
        <p className="mb-8 max-w-sm text-sm text-gray-500 dark:text-gray-400">
          The item you are looking for is currently unavailable or does not exist.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => window.location.reload()}
            className={`${secondaryButtonClass} px-6 py-2.5 text-sm`}
          >
            Retry
          </button>
          <Link href="/products" className={`${primaryButtonClass} px-6 py-2.5 text-sm`}>
            Continue shopping
          </Link>
        </div>
      </div>
    );
  }

  const images = product?.images?.length ? product.images : ["/placeholder-image.jpg"];
  const shownImage = images[Math.min(activeImage, images.length - 1)];
  const price = Number(product?.price) || 0;
  const originalPrice = Number(product?.originalPrice) || 0;
  const discount = originalPrice > price && price > 0 ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;
  const stock = Number(product?.quantity) || 0;
  const isOutOfStock = stock <= 0;
  const averageRating = Number(product?.averageRating) || 0;
  const totalReviews = Number(product?.totalReviews) || 0;
  const hasSpecs = product?.specifications && Object.keys(product.specifications).length > 0;
  const isMaxInCart = Boolean(product?.quantity) && cartQuantity >= product.quantity;

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* Promo strip in the brand yellow */}
      <div className="bg-yellow-400 text-black">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-medium">
          <Truck className="w-4 h-4 shrink-0" />
          <span>Free delivery on every order · Easy 7-day returns</span>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">

        {/* Breadcrumbs */}
        <nav className="mb-5 flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 min-w-0">
          <Link href="/" className="hover:text-foreground transition-colors shrink-0">Home</Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <Link href="/products" className="hover:text-foreground transition-colors shrink-0">Products</Link>
          {product?.brand && (
            <>
              <ChevronRight className="w-3 h-3 shrink-0" />
              <span className="shrink-0">{product.brand}</span>
            </>
          )}
          <ChevronRight className="w-3 h-3 shrink-0" />
          <span className="font-medium text-foreground truncate">{product?.name}</span>
        </nav>

        {/* =========================
            MAIN PRODUCT SECTION
        ========================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* LEFT: Image Gallery */}
          <div className="lg:col-span-6 lg:sticky lg:top-36 space-y-3">
            <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 p-6 sm:p-10">
              <img
                src={shownImage}
                alt={product?.name || "Product"}
                className="max-h-full max-w-full object-contain mix-blend-multiply dark:mix-blend-normal"
              />
              {discount > 0 && (
                <span className="absolute left-4 top-4 rounded-full bg-yellow-400 px-2.5 py-1 text-xs font-bold text-black shadow-sm">
                  {discount}% OFF
                </span>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                {images.map((src, idx) => {
                  const isActive = src === shownImage;
                  return (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      onClick={() => setActiveImage(idx)}
                      aria-label={`Show image ${idx + 1}`}
                      aria-pressed={isActive}
                      className={`flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-gray-50 dark:bg-gray-900 p-1.5 transition-all cursor-pointer ${
                        isActive
                          ? "border-yellow-400 ring-1 ring-yellow-400"
                          : "border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700"
                      }`}
                    >
                      <img src={src} alt="" className="max-h-full max-w-full object-contain mix-blend-multiply dark:mix-blend-normal" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT: Product Info */}
          <div className="lg:col-span-6 space-y-5">

            {/* Title, Rating & Price */}
            <div>
              {product?.brand && (
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  {product.brand}
                </p>
              )}
              <div className="mt-1 flex items-start justify-between gap-3">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight break-words min-w-0">
                  {product?.name}
                </h1>
                <button
                  type="button"
                  onClick={toggleWishlist}
                  aria-pressed={isWishlisted}
                  aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
                  title={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
                  className={`shrink-0 flex h-10 w-10 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                    isWishlisted
                      ? "border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 text-red-500"
                      : "border-gray-200 dark:border-gray-800 text-gray-500 dark:text-gray-400 hover:text-red-500 hover:bg-gray-50 dark:hover:bg-gray-900"
                  }`}
                >
                  <Heart className={`h-5 w-5 ${isWishlisted ? "fill-current" : ""}`} />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {averageRating > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-green-50 dark:bg-green-950/30 px-2.5 py-1 text-xs font-bold text-green-700 dark:text-green-400">
                    {averageRating.toFixed(1)}
                    <Star className="h-3 w-3 fill-current" />
                  </span>
                ) : null}
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {totalReviews > 0 ? `${totalReviews} ratings & reviews` : "No ratings yet"}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-3xl sm:text-4xl font-extrabold tabular-nums">{formatPrice(price)}</span>
                {originalPrice > price && (
                  <span className="text-base text-gray-400 line-through tabular-nums">{formatPrice(originalPrice)}</span>
                )}
                {discount > 0 && (
                  <span className="text-sm font-bold text-green-600 dark:text-green-400">{discount}% off</span>
                )}
              </div>

              <p className="mt-2 text-sm font-medium">
                {isOutOfStock ? (
                  <span className="text-red-600 dark:text-red-400">Currently out of stock</span>
                ) : stock <= 5 ? (
                  <span className="text-yellow-700 dark:text-yellow-300">Only {stock} left in stock</span>
                ) : (
                  <span className="text-green-600 dark:text-green-400">In stock</span>
                )}
              </p>
            </div>

            {/* Purchase card (same card style as the cart summary) */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                {isInCart ? (
                  <div className="flex flex-1 items-center justify-between gap-3 rounded-full border border-gray-200 dark:border-gray-800 bg-background px-2 py-1.5 shadow-sm">
                    <button
                      onClick={() => handleUpdateQuantity('dec')}
                      disabled={isUpdatingCart}
                      className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors disabled:opacity-40 cursor-pointer"
                      aria-label={cartQuantity <= 1 ? "Remove from cart" : "Decrease quantity"}
                    >
                      {cartQuantity <= 1 ? <Trash2 className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                    </button>

                    <div className="flex flex-col items-center leading-tight" aria-live="polite">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">In cart</span>
                      <span className="text-base font-bold tabular-nums">
                        {isUpdatingCart ? "…" : cartQuantity}
                      </span>
                    </div>

                    <button
                      onClick={() => handleUpdateQuantity('inc')}
                      disabled={isUpdatingCart || isMaxInCart}
                      className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      aria-label="Increase quantity"
                      title={isMaxInCart ? `Maximum stock (${product.quantity}) reached` : "Increase quantity"}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    disabled={isOutOfStock || isAddingToCart || isBuyingNow}
                    onClick={() => addToCart(product)}
                    className={`${primaryButtonClass} flex-1 px-6 py-3.5 text-base`}
                  >
                    <ShoppingCart className={`h-5 w-5 ${isAddingToCart ? "animate-pulse" : ""}`} />
                    {isAddingToCart ? "Adding..." : "Add to cart"}
                  </button>
                )}

                <button
                  disabled={isOutOfStock || isAddingToCart || isBuyingNow || isUpdatingCart}
                  onClick={BuyNow}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-foreground text-background hover:bg-foreground/90 active:scale-[0.99] px-6 py-3.5 text-base font-semibold shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500/50"
                >
                  <Zap className={`h-5 w-5 ${isBuyingNow ? "animate-pulse" : ""}`} />
                  {isBuyingNow ? "Buying..." : "Buy now"}
                </button>
              </div>

              {/* In-cart notice */}
              {isInCart && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 dark:border-green-900/50 bg-green-50 dark:bg-green-950/30 px-3 py-2.5 text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-green-700 dark:text-green-400">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {cartQuantity} in your cart · {totalCartCount} {totalCartCount === 1 ? "item" : "items"} total
                  </span>
                  <span className="flex items-center gap-3">
                    <button
                      onClick={() => setShowCartModal(true)}
                      className="font-semibold underline underline-offset-2 hover:text-foreground cursor-pointer"
                    >
                      Details
                    </button>
                    <Link href="/account/cart" className="inline-flex items-center gap-1 font-semibold hover:underline underline-offset-2">
                      <ShoppingBag className="h-3.5 w-3.5" />
                      View cart
                    </Link>
                  </span>
                </div>
              )}

              {/* Delivery & services */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-gray-200 dark:border-gray-800 pt-4 text-sm">
                <div className="flex items-start gap-2.5">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <dt className="font-semibold">{product?.freeShipping === false ? "Delivery" : "Free delivery"}</dt>
                    <dd className="text-xs text-gray-500 dark:text-gray-400">In {product?.deliveryDays || 3} days</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <RotateCcw className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <dt className="font-semibold">{product?.returnDay || 7}-day returns</dt>
                    <dd className="text-xs text-gray-500 dark:text-gray-400">Easy return policy</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Banknote className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <dt className="font-semibold">Cash on Delivery</dt>
                    <dd className="text-xs text-gray-500 dark:text-gray-400">Or pay online with Razorpay</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Headphones className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <dt className="font-semibold">24×7 support</dt>
                    <dd className="text-xs text-gray-500 dark:text-gray-400">We&apos;re here to help</dd>
                  </div>
                </div>
              </dl>
            </div>

            {/* Coupons (the codes accepted at checkout) */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Tag className="h-4 w-4" />
                Coupons for this order
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                <li className="flex items-start gap-2">
                  <span className="shrink-0 rounded-full bg-yellow-100 dark:bg-yellow-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-yellow-800 dark:text-yellow-300">WELCOME10</span>
                  <span className="text-gray-600 dark:text-gray-400">10% instant discount at checkout</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="shrink-0 rounded-full bg-yellow-100 dark:bg-yellow-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-yellow-800 dark:text-yellow-300">QUICK50</span>
                  <span className="text-gray-600 dark:text-gray-400">Flat ₹50 off your order</span>
                </li>
              </ul>
            </div>

            {/* Highlights */}
            {(product?.color || product?.sellerId) && (
              <dl className="grid grid-cols-12 gap-y-3 text-sm">
                {product?.color && (
                  <>
                    <dt className="col-span-4 text-gray-500 dark:text-gray-400">Color</dt>
                    <dd className="col-span-8">
                      <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 dark:border-gray-800 px-3 py-1 text-xs font-semibold capitalize">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-gray-300 dark:border-gray-600"
                          style={{ backgroundColor: product.color.toLowerCase() }}
                        />
                        {product.color}
                      </span>
                    </dd>
                  </>
                )}
                {product?.sellerId && (
                  <>
                    <dt className="col-span-4 text-gray-500 dark:text-gray-400">Seller</dt>
                    <dd className="col-span-8 flex items-center gap-1.5 font-medium">
                      <Store className="h-4 w-4" />
                      Seller #{product.sellerId}
                    </dd>
                  </>
                )}
              </dl>
            )}
          </div>
        </div>

        {/* =========================
            DESCRIPTION, SPECS & RATINGS
        ========================== */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            <section className="rounded-xl border border-gray-200 dark:border-gray-800 p-4 sm:p-5">
              <h2 className="text-lg font-bold">Product description</h2>
              <p className="mt-3 text-sm leading-relaxed text-gray-600 dark:text-gray-300 whitespace-pre-line break-words">
                {product?.description || "No description provided."}
              </p>
            </section>

            {hasSpecs && (
              <section className="rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <h2 className="border-b border-gray-200 dark:border-gray-800 px-4 sm:px-5 py-4 text-lg font-bold">Specifications</h2>
                <dl className="divide-y divide-gray-200 dark:divide-gray-800 text-sm">
                  {Object.entries(product.specifications).map(([key, value]) => (
                    <div key={key} className="grid grid-cols-12 gap-3 px-4 sm:px-5 py-3">
                      <dt className="col-span-5 sm:col-span-4 capitalize text-gray-500 dark:text-gray-400">{key}</dt>
                      <dd className="col-span-7 sm:col-span-8 break-words">{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>

          {/* Ratings & Reviews */}
          <aside className="lg:col-span-4 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-5 sm:p-6">
            <h2 className="text-lg font-bold">Ratings &amp; reviews</h2>
            <div className="mt-4 flex items-center gap-4">
              <span className="text-4xl font-extrabold tabular-nums">{averageRating > 0 ? averageRating.toFixed(1) : "–"}</span>
              <div>
                <div className="flex gap-0.5" aria-label={`${averageRating.toFixed(1)} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-4 w-4 ${s <= Math.round(averageRating) ? "fill-yellow-400 text-yellow-500" : "text-gray-300 dark:text-gray-600"}`}
                    />
                  ))}
                </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {totalReviews > 0 ? `Based on ${totalReviews} ratings` : "Be the first to rate this product"}
                </p>
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => router.push(`/products/reviews?productId=${id}`)}
                className={`${secondaryButtonClass} flex-1 bg-background px-4 py-2 text-sm`}
              >
                All reviews
              </button>
              <button
                onClick={() => router.push(`/products/reviews?productId=${id}&write=true`)}
                className={`${primaryButtonClass} flex-1 px-4 py-2 text-sm`}
              >
                Rate product
              </button>
            </div>
          </aside>
        </div>

      </div>

      {/* View Cart Modal - Shown when item is added or user clicks Details, ONLY if in user's cart */}
      {showCartModal && isInCart && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setShowCartModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl border border-gray-200 dark:border-gray-800 bg-background text-foreground p-6 shadow-2xl animate-in zoom-in-95 duration-150"
          >
            <button
              onClick={() => setShowCartModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-gray-400 hover:text-foreground hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 id="cart-modal-title" className="mb-4 flex items-center gap-2 text-lg font-bold">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-yellow-400 text-black">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              Added to your cart
            </h2>

            {/* Product Snapshot */}
            <div className="flex items-center gap-4 rounded-xl border border-gray-200 dark:border-gray-800 p-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-50 dark:bg-gray-900 p-1.5">
                <img
                  src={cartItem?.productImage || product?.images?.[0] || '/placeholder-image.jpg'}
                  alt={product?.name || 'Product'}
                  className="max-h-full max-w-full object-contain mix-blend-multiply dark:mix-blend-normal"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="truncate text-sm font-semibold">{product?.name}</h4>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {formatPrice(product?.price)} each · Qty {cartQuantity}
                </p>
              </div>
            </div>

            {/* Cart Overview */}
            <dl className="mt-4 space-y-2 rounded-xl bg-gray-50/60 dark:bg-gray-900/40 border border-gray-200 dark:border-gray-800 p-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-gray-500 dark:text-gray-400">Items in cart</dt>
                <dd className="font-semibold">{totalCartCount}</dd>
              </div>
              <div className="flex justify-between border-t border-gray-200 dark:border-gray-800 pt-2">
                <dt className="font-semibold">This item subtotal</dt>
                <dd className="font-extrabold tabular-nums">{formatPrice((Number(product?.price) || 0) * cartQuantity)}</dd>
              </div>
            </dl>

            {/* CTA Buttons */}
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => setShowCartModal(false)}
                className={`${secondaryButtonClass} flex-1 px-4 py-2.5 text-sm`}
              >
                Continue shopping
              </button>
              <button
                onClick={() => {
                  setShowCartModal(false);
                  router.push('/account/cart');
                }}
                className={`${primaryButtonClass} flex-1 px-4 py-2.5 text-sm`}
              >
                <ShoppingBag className="h-4 w-4" />
                View cart
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
