import { useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ArrowUpRight, Menu, Search, ShoppingBag, UserRound, X } from "lucide-react";
import { useCart } from "@/lib/cart";

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  const { itemCount } = useCart();
  const [location, navigate] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState(new URLSearchParams(window.location.search).get("q") ?? "");
  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    navigate(query.trim() ? `/?q=${encodeURIComponent(query.trim())}` : "/");
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f7f7f4] text-[#1d2623]">
      <div className="bg-[#dff06b] px-4 py-2 text-center text-[11px] font-bold uppercase tracking-[0.22em] text-[#233022]">
        <span className="hidden sm:inline">Free shipping on orders over ₹8,000</span>
        <span className="sm:hidden">Free shipping over ₹8,000</span>
        <span className="mx-2 opacity-40">·</span> Demo store — no real payments
      </div>
      <header className="sticky top-0 z-40 border-b border-[#dfe2dc] bg-[#f7f7f4]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[74px] max-w-[1380px] items-center justify-between gap-6 px-5 lg:px-10">
          <Link href="/" className="group flex shrink-0 items-center gap-3" onClick={() => setMobileOpen(false)}>
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#1d2623] text-[17px] font-black tracking-[-0.08em] text-[#dff06b] transition-transform duration-200 group-hover:rotate-[-8deg]">B</span>
            <span className="text-[17px] font-black tracking-[-0.06em]">BYTECART<span className="text-[#93a0f4]">.</span></span>
          </Link>

          <nav className="hidden items-center gap-8 text-[13px] font-semibold text-[#67726c] lg:flex">
            <Link href="/" className={location === "/" ? "text-[#1d2623]" : "transition-colors hover:text-[#1d2623]"}>Shop</Link>
            <a href="#categories" className="transition-colors hover:text-[#1d2623]">Categories</a>
            <a href="#journal" className="transition-colors hover:text-[#1d2623]">The journal</a>
          </nav>

          <div className="hidden flex-1 justify-end gap-3 md:flex">
            <form onSubmit={submitSearch} className="group flex h-10 w-[200px] items-center gap-2 rounded-full border border-[#dfe2dc] bg-white px-4 transition focus-within:border-[#1d2623]">
              <Search className="h-4 w-4 text-[#7b857f]" />
              <input aria-label="Search products" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" className="w-full bg-transparent text-xs font-medium outline-none placeholder:text-[#98a19b]" />
            </form>
            <Link href="/cart" aria-label={`Cart with ${itemCount} items`} className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#dfe2dc] bg-white transition hover:-translate-y-0.5 hover:border-[#1d2623]">
              <ShoppingBag className="h-[17px] w-[17px]" />
              {itemCount > 0 && <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#93a0f4] px-1 text-[10px] font-bold text-[#1d2623]">{itemCount}</span>}
            </Link>
            <button aria-label="Account" onClick={() => alert("Account features are coming soon in this demo.")} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#dfe2dc] bg-white transition hover:-translate-y-0.5 hover:border-[#1d2623]"><UserRound className="h-[17px] w-[17px]" /></button>
          </div>
          <div className="flex items-center gap-2 md:hidden">
            <Link href="/cart" className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#dfe2dc] bg-white"><ShoppingBag className="h-[17px] w-[17px]" />{itemCount > 0 && <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#93a0f4] px-1 text-[10px] font-bold">{itemCount}</span>}</Link>
            <button aria-label={mobileOpen ? "Close menu" : "Open menu"} onClick={() => setMobileOpen(!mobileOpen)} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1d2623] text-white">{mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}</button>
          </div>
        </div>
        {mobileOpen && <div className="border-t border-[#dfe2dc] bg-[#f7f7f4] px-5 py-5 md:hidden"><form onSubmit={submitSearch} className="mb-5 flex h-11 items-center gap-2 rounded-full border border-[#dfe2dc] bg-white px-4"><Search className="h-4 w-4 text-[#7b857f]" /><input aria-label="Search products" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" className="w-full bg-transparent text-sm outline-none" /></form><div className="flex flex-col gap-4 text-sm font-semibold"><Link href="/" onClick={() => setMobileOpen(false)}>Shop all</Link><a href="#categories" onClick={() => setMobileOpen(false)}>Categories</a><a href="#journal" onClick={() => setMobileOpen(false)}>The journal</a></div></div>}
      </header>
      <main>{children}</main>
      <footer className="border-t border-[#dfe2dc] bg-[#eef0ea]" id="journal">
        <div className="mx-auto grid max-w-[1380px] gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.2fr_0.8fr_0.8fr_1.2fr] lg:px-10">
          <div><div className="mb-4 flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1d2623] text-sm font-black text-[#dff06b]">B</span><span className="font-black tracking-[-0.05em]">BYTECART.</span></div><p className="max-w-[230px] text-sm leading-6 text-[#69736d]">Tools for a sharper desk, a quieter mind, and better work.</p></div>
          <div><p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#859087]">Explore</p><div className="flex flex-col gap-3 text-sm font-semibold"><Link href="/">Shop all</Link><a href="#categories">Categories</a><a href="#journal">Journal</a></div></div>
          <div><p className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#859087]">Support</p><div className="flex flex-col gap-3 text-sm font-semibold"><button className="text-left" onClick={() => alert("This is a hackathon demo.")}>Shipping & returns</button><button className="text-left" onClick={() => alert("This is a hackathon demo.")}>Contact us</button><button className="text-left" onClick={() => alert("This is a hackathon demo.")}>FAQ</button></div></div>
          <div className="rounded-2xl bg-[#1d2623] p-5 text-white"><p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#dff06b]">Stay in the loop</p><p className="mb-5 text-xl font-semibold tracking-[-0.04em]">Good gear, no noise.</p><button onClick={() => alert("You’re on the list — demo only.")} className="flex items-center gap-2 text-xs font-bold text-[#dff06b]">Join the list <ArrowUpRight className="h-3.5 w-3.5" /></button></div>
        </div>
        <div className="mx-auto flex max-w-[1380px] flex-col gap-2 border-t border-[#dfe2dc] px-5 py-5 text-[11px] font-medium text-[#859087] sm:flex-row sm:items-center sm:justify-between lg:px-10"><span>© 2026 ByteCart. Tech worth buying.</span><span>Built for the Ctrl+Z for Bugs demo.</span></div>
      </footer>
    </div>
  );
}
