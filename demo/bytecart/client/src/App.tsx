import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import StorefrontLayout from "./components/StorefrontLayout";
import { CartProvider } from "./lib/cart";
import Home from "./pages/Home";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import PaymentProcessing from "./pages/PaymentProcessing";
import PaymentFailed from "./pages/PaymentFailed";
import PaymentSuccess from "./pages/PaymentSuccess";
import NotFound from "./pages/NotFound";

function Router() {
  return <StorefrontLayout><Switch>
    <Route path="/" component={Home} />
    <Route path="/product/:id" component={ProductDetail} />
    <Route path="/cart" component={Cart} />
    <Route path="/checkout" component={Checkout} />
    <Route path="/payment-processing" component={PaymentProcessing} />
    <Route path="/payment-failed" component={PaymentFailed} />
    <Route path="/payment-success" component={PaymentSuccess} />
    <Route path="/404" component={NotFound} />
    <Route component={NotFound} />
  </Switch></StorefrontLayout>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><CartProvider><Toaster /><Router /></CartProvider></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
