import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, ChevronDown, Plus, ShieldCheck, Star } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useCart, formatINR } from "@/lib/cart";
import type { Product } from "../../../shared/catalog";

function ProductCard({ product, index }: { product: Product; index: number }) {
  const { add } = useCart();
  const addToCart = trpc.store.addToCart.useMutation();
  const handleAdd = () => {
    add(product);
    addToCart.mutate({ productId: product.id, quantity: 1 });
    toast.success(`${product.name} added to cart`, { description: "Ready when you are." });
  };
  return <article className="group animate-[fadeUp_500ms_ease-out_both]" style={{ animationDelay: `${index * 55}ms` }}>
    <Link href={`/product/${product.id}`} className="relative mb-4 block overflow-hidden rounded-[22px] bg-[#e5e8e1]" style={{ backgroundColor: product.accent }}>
      <div className="absolute left-4 top-4 z-10 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#536057]"><span className="h-1.5 w-1.5 rounded-full bg-[#93a0f4]" /> {product.eyebrow}</div>
      {product.badge && <span className="absolute right-4 top-4 z-10 rounded-full bg-white/75 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] backdrop-blur">{product.badge}</span>}
      <img src={product.image} alt={product.name} className="aspect-[1.05] w-full object-cover mix-blend-multiply transition duration-500 group-hover:scale-[1.045]" onError={(event) => { event.currentTarget.style.display = "none"; }} />
      <span className="absolute bottom-4 right-4 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-[#1d2623] text-white opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100"><ArrowRight className="h-4 w-4 -rotate-45" /></span>
    </Link>
    <div className="flex items-start justify-between gap-3 px-1">
      <div><Link href={`/product/${product.id}`} className="font-semibold tracking-[-0.03em] transition-colors hover:text-[#6d79d6]">{product.name}</Link><p className="mt-1 max-w-[215px] text-[13px] leading-5 text-[#7a857e]">{product.description}</p><div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-[#7a857e]"><Star className="h-3 w-3 fill-[#e6b548] text-[#e6b548]" /> {product.rating} <span className="font-normal text-[#a3aba5]">({product.reviewCount})</span></div></div>
      <div className="flex shrink-0 flex-col items-end gap-3"><span className="text-sm font-bold tracking-[-0.03em]">{formatINR(product.price)}</span><button aria-label={`Add ${product.name} to cart`} onClick={handleAdd} className="flex h-8 w-8 items-center justify-center rounded-full border border-[#cfd5ce] bg-white transition hover:border-[#1d2623] hover:bg-[#1d2623] hover:text-white"><Plus className="h-4 w-4" /></button></div>
    </div>
  </article>;
}

export default function Home() {
  const [location] = useLocation();
  const { data: products = [], isLoading } = trpc.store.products.useQuery();
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("featured");
  const searchQuery = new URLSearchParams(location.split("?")[1] ?? "").get("q")?.toLowerCase() ?? "";
  const categories = ["All", ...Array.from(new Set(products.map((product) => product.category)))];
  const filtered = useMemo(() => {
    const next = products.filter((product) => (category === "All" || product.category === category) && (!searchQuery || `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(searchQuery)));
    if (sort === "price-low") return [...next].sort((a, b) => a.price - b.price);
    if (sort === "price-high") return [...next].sort((a, b) => b.price - a.price);
    if (sort === "rating") return [...next].sort((a, b) => b.rating - a.rating);
    return next;
  }, [products, category, sort, searchQuery]);

  return <div>
    <section className="mx-auto max-w-[1380px] px-5 pb-12 pt-8 sm:pb-20 sm:pt-12 lg:px-10">
      <div className="relative overflow-hidden rounded-[28px] bg-[#1d2623] text-[#f7f7f4]">
        <div className="absolute -right-20 -top-28 h-[380px] w-[380px] rounded-full border border-[#8994ef]/20" /><div className="absolute -right-8 -top-16 h-[260px] w-[260px] rounded-full border border-[#8994ef]/20" />
        <div className="grid min-h-[480px] items-end lg:grid-cols-[1.1fr_0.9fr]">
          <div className="relative z-10 px-7 pb-9 pt-12 sm:px-12 sm:pb-12 lg:px-16 lg:pb-16"><p className="mb-7 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.22em] text-[#dff06b]"><span className="h-px w-8 bg-[#dff06b]" /> Curated for better work</p><h1 className="max-w-[640px] text-[clamp(3.7rem,8vw,7.7rem)] font-semibold leading-[0.88] tracking-[-0.09em]">The tools<br /><span className="text-[#8994ef]">behind</span> the<br />good stuff.</h1><div className="mt-10 flex flex-col gap-5 sm:flex-row sm:items-center"><Link href="#catalog" className="inline-flex h-12 items-center justify-center gap-3 rounded-full bg-[#dff06b] px-6 text-sm font-bold text-[#1d2623] transition hover:-translate-y-0.5 hover:bg-[#ebfa8b]">Shop the edit <ArrowRight className="h-4 w-4" /></Link><p className="max-w-[205px] text-xs leading-5 text-[#aab3ac]">Considered tech for the way you work, think, and make.</p></div></div>
          <div className="relative hidden h-full min-h-[480px] overflow-hidden lg:block"><div className="absolute inset-y-7 right-10 w-[78%] overflow-hidden rounded-[26px] bg-[#dfe7ce]"><img src="https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1100&q=88" alt="Minimal laptop workspace" className="h-full w-full object-cover mix-blend-multiply" onError={(event) => { event.currentTarget.style.display = "none"; }} /><div className="absolute inset-0 bg-gradient-to-tr from-[#d5e6bf]/80 via-transparent to-[#8994ef]/15" /><div className="absolute bottom-6 left-6 max-w-[165px] text-xs font-semibold leading-5 text-[#25332c]">Make space for the work that only you can do.</div></div></div>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3"><div className="flex items-center gap-3 rounded-2xl border border-[#dfe2dc] bg-white px-4 py-4"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#edf4d6]"><ShieldCheck className="h-4 w-4 text-[#68783b]" /></span><div><p className="text-xs font-bold">2-year warranty</p><p className="mt-0.5 text-[11px] text-[#8b958e]">Built for the long run</p></div></div><div className="flex items-center gap-3 rounded-2xl border border-[#dfe2dc] bg-white px-4 py-4"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e8e8fb]"><Star className="h-4 w-4 fill-[#7884df] text-[#7884df]" /></span><div><p className="text-xs font-bold">4.8 average rating</p><p className="mt-0.5 text-[11px] text-[#8b958e]">Loved by detail people</p></div></div><div className="flex items-center gap-3 rounded-2xl border border-[#dfe2dc] bg-white px-4 py-4"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f7edd2]"><ArrowRight className="h-4 w-4 text-[#ad8130]" /></span><div><p className="text-xs font-bold">Free shipping</p><p className="mt-0.5 text-[11px] text-[#8b958e]">On orders over ₹8,000</p></div></div></div>
    </section>

    <section id="catalog" className="mx-auto max-w-[1380px] scroll-mt-28 px-5 pb-24 lg:px-10">
      <div className="mb-9 flex flex-col gap-5 border-b border-[#dfe2dc] pb-6 sm:flex-row sm:items-end sm:justify-between"><div><p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#859087]">The current edit</p><h2 className="text-3xl font-semibold tracking-[-0.06em] sm:text-4xl">Good things, chosen well.</h2></div><div className="flex items-center gap-3"><div className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-[#e9ece6] p-1">{categories.map((item) => <button key={item} onClick={() => setCategory(item)} className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold transition ${category === item ? "bg-white text-[#1d2623] shadow-sm" : "text-[#7e8981] hover:text-[#1d2623]"}`}>{item}</button>)}</div><div className="relative hidden sm:block"><select aria-label="Sort products" value={sort} onChange={(event) => setSort(event.target.value)} className="h-10 appearance-none rounded-full border border-[#dfe2dc] bg-white pl-4 pr-9 text-xs font-semibold outline-none"><option value="featured">Featured</option><option value="rating">Top rated</option><option value="price-low">Price: low</option><option value="price-high">Price: high</option></select><ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-[#7e8981]" /></div></div></div>
      {searchQuery && <p className="mb-6 text-sm text-[#758078]">Showing results for <strong className="text-[#1d2623]">“{searchQuery}”</strong></p>}
      {isLoading ? <div className="grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{[1,2,3,4,5,6].map((item) => <div key={item} className="animate-pulse"><div className="aspect-[1.05] rounded-[22px] bg-[#e9ece6]" /><div className="mt-4 h-4 w-2/3 rounded bg-[#e9ece6]" /><div className="mt-2 h-3 w-1/2 rounded bg-[#e9ece6]" /></div>)}</div> : filtered.length ? <div className="grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}</div> : <div className="rounded-3xl border border-dashed border-[#cfd5ce] py-20 text-center"><p className="text-lg font-semibold">No products found</p><p className="mt-2 text-sm text-[#7e8981]">Try a different search or category.</p></div>}
    </section>
  </div>;
}
