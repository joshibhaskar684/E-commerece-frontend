"use client";

import { Pagination } from "@mui/material";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { ChevronRight, Truck } from "lucide-react";
import { getProducts, getProductswithCategory } from "@/redux-store/products/action";
import Sidebar from "@/components/Products/Sidebar/Sidebar";
import ProductCard from "@/components/Products/ProductCard/ProductCard";
import ProductNotFoundCard from "@/components/Products/ProductNotFoundCard/ProductNotFoundCard";
import { CategoryData } from "@/components/Home/HomeComponent/CategorySection/CategoryData";

// Category chips reuse the home page categories
const CATEGORY_CHIPS = CategoryData.map((c) => ({
  name: c.name,
  href: c.path,
  value: new URLSearchParams(c.path.split("?")[1] || "").get("category") || "",
}));

const discountOf = (p) =>
  Number(p?.originalPrice) > Number(p?.price) ? (p.originalPrice - p.price) / p.originalPrice : 0;

export default function ProductsClient() {
  const dispatch = useDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [sortOption, setSortOption] = useState(null);

  // Page, size and category come from the URL so category links and pagination stay in sync
  const pageno = Number(searchParams.get("pageno")) || 1;
  const pagesize = Number(searchParams.get("pagesize")) || 12;
  const category = searchParams.get("category") || null;

  const products = useSelector((state) => state.ProductReducer.products);
  const isLoading = useSelector((state) => state.ProductReducer.isLoading);

  useEffect(() => {
    if (!category) {
      dispatch(getProducts({ pageno, pagesize }));
      return;
    }
    dispatch(getProductswithCategory({ pageno, pagesize, category }));
  }, [dispatch, pageno, pagesize, category]);

  const totalPages = products?.totalPages || 1;
  const totalElements = products?.totalElements ?? products?.content?.length ?? 0;

  // The products API has no sort parameter, so the loaded page is sorted here
  const sortedProducts = useMemo(() => {
    const list = [...(products?.content || [])];
    if (sortOption === "price_asc") list.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    else if (sortOption === "price_desc") list.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    else if (sortOption === "discount") list.sort((a, b) => discountOf(b) - discountOf(a));
    return list;
  }, [products, sortOption]);

  const activeChip = CATEGORY_CHIPS.find((c) => c.value.toLowerCase() === (category || "").toLowerCase());
  const pageTitle = category
    ? activeChip?.name || category.charAt(0).toUpperCase() + category.slice(1)
    : "All Products";

  const handlePaginationChange = (_, page) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("pageno", page);
    router.push(`?${params.toString()}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const showSkeleton = isLoading || products === null;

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

        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-5">
          <div>
            <nav className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-1.5">
              <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
              <ChevronRight className="w-3 h-3" />
              {category ? (
                <>
                  <Link href="/products" className="hover:text-foreground transition-colors">Products</Link>
                  <ChevronRight className="w-3 h-3" />
                  <span className="font-medium text-foreground">{pageTitle}</span>
                </>
              ) : (
                <span className="font-medium text-foreground">Products</span>
              )}
            </nav>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{pageTitle}</h1>
            {!showSkeleton && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                {totalElements} {totalElements === 1 ? "product" : "products"}
              </p>
            )}
          </div>

          <Sidebar sortOption={sortOption} setSortOption={setSortOption} />
        </div>

        {/* Category chips */}
        <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {[{ name: "All", href: "/products", value: "" }, ...CATEGORY_CHIPS].map((chip) => {
            const isActive = chip.value
              ? chip.value.toLowerCase() === (category || "").toLowerCase()
              : !category;
            return (
              <Link
                key={chip.name}
                href={chip.href}
                aria-current={isActive ? "page" : undefined}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-yellow-400 text-black shadow-sm"
                    : "border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-gray-800"
                }`}
              >
                {chip.name}
              </Link>
            );
          })}
        </div>

        {/* Product Grid */}
        {showSkeleton ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5 animate-pulse">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
                <div className="aspect-square w-full bg-foreground/10" />
                <div className="space-y-2 p-4">
                  <div className="h-3 w-1/3 rounded bg-foreground/10" />
                  <div className="h-4 w-4/5 rounded bg-foreground/10" />
                  <div className="h-5 w-1/2 rounded bg-foreground/10" />
                </div>
              </div>
            ))}
          </div>
        ) : sortedProducts.length === 0 ? (
          <ProductNotFoundCard
            message={category ? `We don't have any ${pageTitle.toLowerCase()} products yet. Try another category.` : undefined}
          />
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5">
              {sortedProducts.map((item, index) => (
                <ProductCard product={item} key={item.id || index} />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-10 flex justify-center">
                <Pagination
                  count={totalPages}
                  page={pageno}
                  onChange={handlePaginationChange}
                  shape="circular"
                  sx={{
                    "& .MuiPaginationItem-root": {
                      color: "var(--foreground)",
                      fontWeight: 600,
                      fontFamily: "inherit",
                    },
                    "& .MuiPaginationItem-root:hover": {
                      backgroundColor: "rgba(250, 204, 21, 0.15)",
                    },
                    "& .Mui-selected": {
                      backgroundColor: "#facc15 !important",
                      color: "#000 !important",
                    },
                  }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
