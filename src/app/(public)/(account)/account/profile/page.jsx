"use client";

import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import Cookies from "js-cookie";
import Link from "next/link";
import axios from "axios";
import { GetUser } from "@/redux-store/user/action";
import { CLEAR_CART_SUCCESS } from "@/redux-store/cart/actiontype";
import {
  User,
  Package,
  Heart,
  ShoppingBag,
  HelpCircle,
  LogOut,
  Mail,
  Phone,
  ChevronRight,
  AlertCircle
} from "lucide-react";

// Shortcuts to the account pages that exist
const SHORTCUTS = [
  { name: "My Orders", description: "Track, cancel or reorder", href: "/account/orders", icon: Package },
  { name: "My Cart", description: "Review items and check out", href: "/account/cart", icon: ShoppingBag },
  { name: "Wishlist", description: "Products you saved for later", href: "/account/wishlist", icon: Heart },
  { name: "Help & Policies", description: "Returns, refunds and shipping", href: "/policy", icon: HelpCircle },
];

const getInitials = (name) =>
  (name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || null;

export default function ProfilePage() {
  const dispatch = useDispatch();
  const router = useRouter();

  const { user, loading, error } = useSelector((state) => state.UserReducer);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const fetchProfile = () => {
    const token = Cookies.get("usertoken");
    if (token) {
      dispatch(GetUser({ token }));
    }
  };

  useEffect(() => {
    fetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // Same logout flow as the navbar: clear the server cookie, the client cookie and the cart
  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await axios.post("/api/logout", {}, { withCredentials: true });
    } catch (err) {
      console.error("Logout failed", err);
    } finally {
      Cookies.remove("usertoken");
      dispatch({ type: CLEAR_CART_SUCCESS, payload: null });
      router.push("/");
      router.refresh();
    }
  };

  const initials = getInitials(user?.name);
  const details = [
    { label: "Full name", value: user?.name, icon: User },
    { label: "Email address", value: user?.email, icon: Mail },
    { label: "Mobile number", value: user?.mobileno, icon: Phone },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* Promo strip in the brand yellow */}
      <div className="bg-yellow-400 text-black">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-medium">
          <User className="w-4 h-4 shrink-0" />
          <span>Your orders, cart and wishlist in one place</span>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">

        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <nav className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-1.5">
              <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
              <ChevronRight className="w-3 h-3" />
              <span className="font-medium text-foreground">My Account</span>
            </nav>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">My Account</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {user?.name ? `Welcome back, ${user.name.split(" ")[0]}` : "Manage your details and orders"}
            </p>
          </div>

          <button
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {isLoggingOut ? "Logging out..." : "Logout"}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* Profile card (same card style as the cart summary) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-36">
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-5 sm:p-6">
              {loading && !user ? (
                <div className="flex items-center gap-4 animate-pulse">
                  <div className="h-16 w-16 rounded-full bg-foreground/10" />
                  <div className="flex-1 space-y-2">
                    <div className="h-5 w-2/3 rounded-md bg-foreground/10" />
                    <div className="h-4 w-1/2 rounded-md bg-foreground/10" />
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-yellow-400 text-xl font-bold text-black">
                    {initials || <User className="h-7 w-7" />}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-bold">{user?.name || "Your account"}</h2>
                    {user?.email && (
                      <p className="truncate text-sm text-gray-500 dark:text-gray-400">{user.email}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* Details & Shortcuts */}
          <div className="lg:col-span-8 flex flex-col gap-6">

            {/* Personal Information */}
            <section className="rounded-xl border border-gray-200 dark:border-gray-800" aria-labelledby="personal-info-title">
              <h2 id="personal-info-title" className="border-b border-gray-200 dark:border-gray-800 px-4 sm:px-5 py-4 text-base font-semibold">
                Personal information
              </h2>

              {loading && !user ? (
                <div className="divide-y divide-gray-200 dark:divide-gray-800 animate-pulse">
                  {details.map((d) => (
                    <div key={d.label} className="flex items-center gap-3 px-4 sm:px-5 py-4">
                      <div className="h-9 w-9 rounded-full bg-foreground/10" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-24 rounded bg-foreground/10" />
                        <div className="h-4 w-48 max-w-full rounded bg-foreground/10" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : error && !user ? (
                <div className="flex flex-col items-center px-4 py-10 text-center">
                  <AlertCircle className="mb-3 h-8 w-8 text-red-500" strokeWidth={1.5} />
                  <p className="text-sm font-semibold">Couldn&apos;t load your profile</p>
                  <p className="mt-1 mb-4 text-xs text-gray-500 dark:text-gray-400">Check your connection or log in again.</p>
                  <button
                    onClick={fetchProfile}
                    className="rounded-full bg-yellow-400 hover:bg-yellow-500 px-5 py-2 text-sm font-semibold text-black shadow-sm transition-colors cursor-pointer"
                  >
                    Try again
                  </button>
                </div>
              ) : (
                <dl className="divide-y divide-gray-200 dark:divide-gray-800">
                  {details.map(({ label, value, icon: Icon }) => (
                    <div key={label} className="flex items-center gap-3 px-4 sm:px-5 py-4">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
                        <dd className={`truncate text-sm font-semibold ${value ? "" : "text-gray-400 dark:text-gray-500 font-normal"}`}>
                          {value || "Not provided"}
                        </dd>
                      </div>
                    </div>
                  ))}
                </dl>
              )}
            </section>

            {/* Shortcuts */}
            <section aria-labelledby="shortcuts-title">
              <h2 id="shortcuts-title" className="mb-3 text-base font-semibold">Shortcuts</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SHORTCUTS.map(({ name, description, href, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    className="group flex items-center gap-3 rounded-xl border border-gray-200 dark:border-gray-800 p-4 hover:shadow-md hover:border-gray-300 dark:hover:border-gray-700 transition-all"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-yellow-400 text-black">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{name}</span>
                      <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{description}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-gray-400 group-hover:translate-x-0.5 group-hover:text-foreground transition-all" />
                  </Link>
                ))}
              </div>
            </section>

          </div>
        </div>
      </div>
    </div>
  );
}
