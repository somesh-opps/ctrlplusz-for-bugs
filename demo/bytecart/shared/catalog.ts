export type Product = {
  id: string;
  name: string;
  eyebrow: string;
  description: string;
  longDescription: string;
  price: number;
  rating: number;
  reviewCount: number;
  category: string;
  image: string;
  accent: string;
  badge?: string;
  specs: { label: string; value: string }[];
};

export const products: Product[] = [
  {
    id: "pro-wireless-headphones",
    name: "Pro Wireless Headphones",
    eyebrow: "Audio / 01",
    description: "A quieter, clearer way to get in the zone.",
    longDescription: "Studio-tuned sound, adaptive noise cancelling, and a fit that disappears after the first track. Built for long workdays and late-night flights.",
    price: 8499,
    rating: 4.9,
    reviewCount: 328,
    category: "Audio",
    image: "https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1200&q=88",
    accent: "#d8e6d0",
    badge: "Editor’s pick",
    specs: [
      { label: "Battery", value: "38 hours" },
      { label: "Connectivity", value: "Bluetooth 5.3" },
      { label: "Weight", value: "254 g" },
      { label: "Warranty", value: "2 years" },
    ],
  },
  {
    id: "studio-mechanical-keyboard",
    name: "Studio Mechanical Keyboard",
    eyebrow: "Desk / 02",
    description: "Tactile, considered, and made for the daily draft.",
    longDescription: "A low-profile mechanical board with warm tactile switches, a solid aluminum frame, and a calm, distraction-free layout.",
    price: 6999,
    rating: 4.8,
    reviewCount: 214,
    category: "Desk",
    image: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1200&q=88",
    accent: "#e7dfcf",
    specs: [
      { label: "Switches", value: "Tactile low-profile" },
      { label: "Layout", value: "75% / hot-swap" },
      { label: "Connection", value: "USB-C + wireless" },
      { label: "Material", value: "CNC aluminum" },
    ],
  },
  {
    id: "ultrawide-4k-monitor",
    name: "Ultrawide 4K Monitor",
    eyebrow: "Display / 03",
    description: "More room for the work that matters.",
    longDescription: "A color-accurate 32-inch display with a single-cable setup, crisp 4K detail, and enough real estate to keep your tools in view.",
    price: 38999,
    rating: 4.7,
    reviewCount: 96,
    category: "Display",
    image: "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=1200&q=88",
    accent: "#d9e1e9",
    badge: "New",
    specs: [
      { label: "Panel", value: "32-inch IPS" },
      { label: "Resolution", value: "3840 × 2160" },
      { label: "Refresh rate", value: "144 Hz" },
      { label: "Ports", value: "USB-C / HDMI / DP" },
    ],
  },
  {
    id: "precision-wireless-mouse",
    name: "Precision Wireless Mouse",
    eyebrow: "Desk / 04",
    description: "The quiet click your workflow was missing.",
    longDescription: "An ergonomic, ultra-quiet mouse with a precision sensor, sculpted thumb rest, and days of battery life between charges.",
    price: 3299,
    rating: 4.8,
    reviewCount: 187,
    category: "Desk",
    image: "https://images.unsplash.com/photo-1527814050087-3793815479db?auto=format&fit=crop&w=1200&q=88",
    accent: "#e4e5df",
    specs: [
      { label: "Sensor", value: "26K precision" },
      { label: "Battery", value: "70 days" },
      { label: "Modes", value: "Bluetooth / 2.4 GHz" },
      { label: "Weight", value: "89 g" },
    ],
  },
  {
    id: "modular-usb-c-dock",
    name: "Modular USB-C Dock",
    eyebrow: "Connect / 05",
    description: "One clean cable for a more capable desk.",
    longDescription: "A compact dock that turns one USB-C port into a considered command center for display, charging, storage, and peripherals.",
    price: 5799,
    rating: 4.6,
    reviewCount: 121,
    category: "Connect",
    image: "https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=1200&q=88",
    accent: "#e5ddd4",
    specs: [
      { label: "Output", value: "100 W pass-through" },
      { label: "Display", value: "Dual 4K support" },
      { label: "Ports", value: "11 total" },
      { label: "Body", value: "Recycled aluminum" },
    ],
  },
  {
    id: "halo-smart-desk-lamp",
    name: "Halo Smart Desk Lamp",
    eyebrow: "Atmosphere / 06",
    description: "Good light, better focus.",
    longDescription: "A warm, beautifully weighted desk lamp with adaptive daylight modes and a touch dial that makes the right light feel effortless.",
    price: 4499,
    rating: 4.9,
    reviewCount: 76,
    category: "Atmosphere",
    image: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1200&q=88",
    accent: "#efe5cf",
    badge: "Bestseller",
    specs: [
      { label: "Temperature", value: "2700–6500 K" },
      { label: "Control", value: "Touch dial" },
      { label: "Modes", value: "Focus / relax / wake" },
      { label: "Warranty", value: "2 years" },
    ],
  },
];

export const categories = ["All", ...Array.from(new Set(products.map((product) => product.category)))];

export function getProduct(id: string) {
  return products.find((product) => product.id === id);
}

export function calculateTotals(items: { productId: string; quantity: number }[], coupon?: string) {
  const subtotal = items.reduce((sum, item) => {
    const product = getProduct(item.productId);
    return sum + (product?.price ?? 0) * item.quantity;
  }, 0);
  const discount = coupon?.trim().toUpperCase() === "SAVE20" ? Math.round(subtotal * 0.2) : 0;
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round(taxable * 0.18);
  return { subtotal, discount, tax, total: taxable + tax };
}
