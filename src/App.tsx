import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/contexts/AuthContext";
import { CartProvider } from "@/contexts/CartContext";
import { DEFAULT_TENANT_ID, DEFAULT_TENANT_SLUG } from "@/lib/tenantModel";

// Surface 1: Platform Marketing, Walkthrough & Hardware Shop
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Shop from "./pages/Shop";
import CollectionPage from "./pages/CollectionPage";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import OrderConfirmation from "./pages/OrderConfirmation";
import Onboarding from "./pages/Onboarding";
import Login from "./pages/Login";
import StarterKit from "./pages/StarterKit";
import Templates from "./pages/Templates";
import StayOpenOffline from "./pages/StayOpenOffline";
import TestRun from "./pages/TestRun";
import InvestorDemo from "./pages/InvestorDemo";
import Audit from "./pages/Audit";
import Orders from "./pages/Orders";
import OrderDetail from "./pages/OrderDetail";
import Status from "./pages/Status";

// Surface 2: Owner Builder Studio (Control Plane)
import Studio from "./pages/Studio";

// Surface 3: Published Restaurant Entity (Live Runtime)
import PublishedStorefront from "./pages/published/PublishedStorefront";
import FloorOpsRuntime from "./pages/published/FloorOpsRuntime";

const queryClient = new QueryClient();

const ScrollToHash = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const id = hash.slice(1);
      const timer = window.setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname, hash]);
  return null;
};

const App = () => (
  <ThemeProvider defaultTheme="light">
    <AuthProvider>
      <CartProvider>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <ScrollToHash />
              <Routes>
                {/* ================= SURFACE 1: PLATFORM MARKETING & SHOP ================= */}
                <Route path="/" element={<Index />} />
                <Route path="/demo" element={<InvestorDemo />} />
                <Route path="/investor" element={<InvestorDemo />} />
                <Route path="/investor-demo" element={<InvestorDemo />} />
                <Route path="/walkthrough" element={<InvestorDemo />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/starter" element={<StarterKit />} />
                <Route path="/starter-kit" element={<StarterKit />} />
                <Route path="/collections/:handle" element={<CollectionPage />} />
                <Route path="/products/:handle" element={<ProductDetail />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/order-confirmation" element={<OrderConfirmation />} />
                <Route path="/orders" element={<Orders />} />
                <Route path="/orders/:id" element={<OrderDetail />} />
                <Route path="/onboarding" element={<Onboarding />} />
                <Route path="/login" element={<Login />} />
                <Route path="/stay-open-offline" element={<StayOpenOffline />} />
                <Route path="/templates" element={<Templates />} />
                <Route path="/test-run" element={<TestRun />} />
                <Route path="/weekend-test" element={<TestRun />} />
                <Route path="/audit" element={<Audit />} />
                <Route path="/platform-audit" element={<Audit />} />
                <Route path="/status" element={<Status />} />

                {/* ================= SURFACE 2: OWNER BUILDER STUDIO (CONTROL PLANE) ================= */}
                <Route
                  path="/studio"
                  element={<Navigate to={`/studio/${DEFAULT_TENANT_ID}/design`} replace />}
                />
                <Route path="/studio/:tenantId" element={<Studio />} />
                <Route path="/studio/:tenantId/:section" element={<Studio />} />

                {/* ================= SURFACE 3: PUBLISHED RESTAURANT ENTITY (LIVE RUNTIME) ================= */}
                <Route path="/r/:slug" element={<PublishedStorefront />} />
                <Route path="/r/:slug/ops" element={<FloorOpsRuntime />} />
                <Route path="/r/:slug/ops/:tab" element={<FloorOpsRuntime />} />

                {/* ================= LEGACY ROUTE REDIRECTS ================= */}
                <Route
                  path="/pos"
                  element={<Navigate to={`/r/${DEFAULT_TENANT_SLUG}/ops?tab=register`} replace />}
                />
                <Route
                  path="/kds"
                  element={<Navigate to={`/r/${DEFAULT_TENANT_SLUG}/ops?tab=kds`} replace />}
                />
                <Route
                  path="/kitchen"
                  element={<Navigate to={`/r/${DEFAULT_TENANT_SLUG}/ops?tab=kds`} replace />}
                />
                <Route
                  path="/inventory"
                  element={<Navigate to={`/r/${DEFAULT_TENANT_SLUG}/ops?tab=inventory`} replace />}
                />
                <Route
                  path="/stock"
                  element={<Navigate to={`/r/${DEFAULT_TENANT_SLUG}/ops?tab=inventory`} replace />}
                />
                <Route
                  path="/daily-sales"
                  element={<Navigate to={`/r/${DEFAULT_TENANT_SLUG}/ops?tab=sales`} replace />}
                />
                <Route
                  path="/sales-summary"
                  element={<Navigate to={`/r/${DEFAULT_TENANT_SLUG}/ops?tab=sales`} replace />}
                />
                <Route
                  path="/z-report"
                  element={<Navigate to={`/r/${DEFAULT_TENANT_SLUG}/ops?tab=sales`} replace />}
                />
                <Route
                  path="/dashboard"
                  element={<Navigate to={`/studio/${DEFAULT_TENANT_ID}/business`} replace />}
                />
                <Route
                  path="/templates-logo"
                  element={<Navigate to={`/studio/${DEFAULT_TENANT_ID}/design`} replace />}
                />
                <Route
                  path="/website-templates"
                  element={<Navigate to={`/studio/${DEFAULT_TENANT_ID}/design`} replace />}
                />
                <Route
                  path="/qr-menu"
                  element={<Navigate to={`/studio/${DEFAULT_TENANT_ID}/floor`} replace />}
                />
                <Route
                  path="/qr"
                  element={<Navigate to={`/studio/${DEFAULT_TENANT_ID}/floor`} replace />}
                />
                <Route
                  path="/devices"
                  element={<Navigate to={`/studio/${DEFAULT_TENANT_ID}/floor`} replace />}
                />
                <Route
                  path="/locations"
                  element={<Navigate to={`/studio/${DEFAULT_TENANT_ID}/business?sub=locations`} replace />}
                />
                <Route
                  path="/multi-location"
                  element={<Navigate to={`/studio/${DEFAULT_TENANT_ID}/business?sub=locations`} replace />}
                />
                <Route
                  path="/group"
                  element={<Navigate to={`/studio/${DEFAULT_TENANT_ID}/business?sub=locations`} replace />}
                />

                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </TooltipProvider>
        </QueryClientProvider>
      </CartProvider>
    </AuthProvider>
  </ThemeProvider>
);

export default App;
