import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Menu,
  X,
  ChevronDown,
  LogOut,
  Heart,
  Package,
  Layers,
} from 'lucide-react';
import { fetchCollections, FALLBACK_COLLECTIONS, type CatalogCollection } from '@/lib/catalog';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { DEFAULT_TENANT_ID } from '@/lib/tenantModel';

const MARKETING_LINKS = [
  { to: '/', label: 'Overview' },
  { to: '/demo', label: '12-Chapter Walkthrough' },
  { to: '/#pricing', label: 'Pricing' },
  { to: '/shop', label: 'Hardware Shop' },
];

const Header: React.FC = () => {
  const { count } = useCart();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collections, setCollections] = useState<CatalogCollection[]>(FALLBACK_COLLECTIONS);
  const [openShop, setOpenShop] = useState(false);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchCollections().then((rows) => {
      if (alive && rows.length > 0) setCollections(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

  const handlePricingClick = (e: React.MouseEvent) => {
    if (location.pathname === '/') {
      e.preventDefault();
      document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
      setMobile(false);
    }
  };

  return (
    <header
      className="sticky top-0 z-50 border-b border-orange-100 bg-white/95 backdrop-blur-md"
      data-testid="public-marketing-header"
    >
      <div className="h-1 w-full bg-gradient-to-r from-fuchsia-500 via-orange-500 to-amber-400" />

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          className="group flex shrink-0 items-center gap-2 whitespace-nowrap font-extrabold tracking-tight text-slate-900"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-md">
            <Heart className="h-5 w-5 fill-current" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-base sm:text-lg">
              <span className="text-gradient-vibe">Love</span> Local Eats
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              POS
            </span>
          </span>
        </Link>

        {/* Strict Public Marketing Nav — zero POS/KDS/Inventory/Z-Close operational tabs */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Platform">
          {MARKETING_LINKS.map((l) => {
            if (l.to === '/shop') {
              return (
                <div
                  key={l.to}
                  className="relative"
                  onMouseEnter={() => setOpenShop(true)}
                  onMouseLeave={() => setOpenShop(false)}
                >
                  <Link
                    to="/shop"
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-orange-50 hover:text-orange-600"
                  >
                    {l.label}
                    <ChevronDown className={`h-3.5 w-3.5 transition ${openShop ? 'rotate-180' : ''}`} />
                  </Link>
                  {openShop && collections.length > 0 && (
                    <div className="absolute left-0 top-full w-60 rounded-xl border border-orange-100 bg-white p-2 shadow-xl">
                      <Link
                        to="/shop"
                        onClick={() => setOpenShop(false)}
                        className="block rounded-lg px-3 py-2 text-sm font-bold text-slate-900 hover:bg-amber-50 hover:text-orange-600"
                      >
                        All Hardware &amp; Services
                      </Link>
                      <div className="my-1 border-t border-slate-100" />
                      {collections.map((c) => (
                        <Link
                          key={c.id}
                          to={`/collections/${c.handle}`}
                          onClick={() => setOpenShop(false)}
                          className="block rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-amber-50 hover:text-orange-600"
                        >
                          {c.title}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            if (l.to === '/#pricing') {
              return (
                <a
                  key={l.to}
                  href="/#pricing"
                  onClick={handlePricingClick}
                  className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-orange-50 hover:text-orange-600"
                >
                  {l.label}
                </a>
              );
            }

            return (
              <Link
                key={l.to}
                to={l.to}
                className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-orange-50 hover:text-orange-600"
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/cart"
            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-700 transition hover:bg-orange-50 hover:text-orange-600"
            aria-label="Cart"
          >
            <ShoppingCart className="h-5 w-5" />
            {count > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-fuchsia-500 to-orange-500 px-1 text-[11px] font-bold text-white">
                {count}
              </span>
            )}
          </Link>

          <Link
            to={`/studio/${DEFAULT_TENANT_ID}`}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700 xl:inline-flex"
          >
            <Layers className="h-3.5 w-3.5 text-orange-600" />
            Builder Studio
          </Link>

          {user ? (
            <>
              <Link
                to="/orders"
                className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-orange-50 hover:text-orange-600 sm:flex"
              >
                <Package className="h-4 w-4" /> Orders
              </Link>
              <button
                onClick={async () => {
                  await signOut();
                  navigate('/');
                }}
                className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:flex"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="hidden whitespace-nowrap rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-block"
            >
              Sign in
            </Link>
          )}

          <Link
            to="/onboarding"
            className="hidden whitespace-nowrap rounded-lg bg-gradient-to-r from-fuchsia-600 to-orange-500 px-4 py-2 text-sm font-extrabold text-white shadow-sm transition hover:opacity-95 md:inline-block"
          >
            Start free
          </Link>

          <button
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-700 transition hover:bg-orange-50 lg:hidden"
            onClick={() => setMobile((m) => !m)}
            aria-label="Menu"
          >
            {mobile ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobile && (
        <div className="border-t border-orange-100 bg-white px-4 py-3 lg:hidden">
          {MARKETING_LINKS.map((l) =>
            l.to === '/#pricing' ? (
              <a
                key={l.to}
                href="/#pricing"
                onClick={handlePricingClick}
                className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-amber-50 hover:text-orange-600"
              >
                {l.label}
              </a>
            ) : (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setMobile(false)}
                className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-amber-50 hover:text-orange-600"
              >
                {l.label}
              </Link>
            ),
          )}
          <div className="mt-2 border-t border-orange-100 pt-2">
            <Link
              to={`/studio/${DEFAULT_TENANT_ID}`}
              onClick={() => setMobile(false)}
              className="block rounded-lg px-3 py-2 text-sm font-bold text-orange-700 hover:bg-amber-50"
            >
              Open Owner Builder Studio
            </Link>
            <Link
              to={user ? '/orders' : '/login'}
              onClick={() => setMobile(false)}
              className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-amber-50"
            >
              {user ? 'My orders' : 'Sign in'}
            </Link>
            <Link
              to="/onboarding"
              onClick={() => setMobile(false)}
              className="mt-2 block rounded-lg bg-gradient-to-r from-fuchsia-600 to-orange-500 px-3 py-2 text-center text-sm font-extrabold text-white"
            >
              Start free
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
