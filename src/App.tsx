import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import CartBubble from "./components/CartBubble";
import PageLoading from './components/PageLoading';
import PageErrorBoundary from './components/PageErrorBoundary';
import { RESERVATION_MENU_PATH } from './lib/reservationMenu';

const Guia = lazy(() => import('./pages/Guia'));
const Home = lazy(() => import('./pages/Home'));
const Musica = lazy(() => import('./pages/Musica'));
const CatalogoPage = lazy(() => import('./pages/CatalogoPage'));
const Catalogo = lazy(() => import('./pages/Catalogo'));
const ArmarPedido = lazy(() => import('./pages/ArmarPedido'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const OrderDetailPage = lazy(() => import('./pages/admin/OrderDetailPage'));
const Terminos = lazy(() => import('./pages/Terminos'));
const Contacto = lazy(() => import('./pages/Contacto'));
const EventsExperience = lazy(() => import('./pages/EventsExperience'));
const MenuDelDia = lazy(() => import('./pages/MenuDelDia'));
const ElegirPedido = lazy(() => import('./pages/ElegirPedido'));
const Reservas = lazy(() => import('./pages/Reservas'));
const ReservationMenuPage = lazy(() => import('./pages/ReservationMenuPage'));
const AdminAuth = lazy(() => import('./components/AdminAuth'));

function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location.pathname]);

  return null;
}

function AppLayout() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/admin");

  return (
    <div className={`min-h-dvh flex flex-col ${isAdmin ? "bg-gray-50 text-neutral-900" : "public-site bg-crema text-neutral-900"}`}>
      <ScrollToTop />
      {!isAdmin && <Navbar />}
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <div id="contenido" tabIndex={-1} className="flex-1 min-w-0">
        <PageErrorBoundary key={location.pathname.startsWith('/armar') ? '/armar' : location.pathname}><Suspense fallback={<PageLoading />}><Routes>
          <Route path="/" element={<Home />} />
          <Route path="/musica" element={<Musica />} />
          <Route path="/guia" element={<Guia />} />
          <Route path="/catalogo" element={<CatalogoPage />} />
          <Route path="/productos" element={<Catalogo productType="otro" />} />
          <Route path="/menu-del-dia" element={<MenuDelDia />} />
          <Route path="/elegir-pedido" element={<ElegirPedido />} />
          <Route path="/reservas" element={<Reservas />} />
          <Route path={`${RESERVATION_MENU_PATH}/:token`} element={<ReservationMenuPage />} />
          <Route path="/experiencia" element={<EventsExperience />} />
          <Route path="/eventos" element={<EventsExperience />} />
          <Route path="/armar/*" element={<ArmarPedido />} />
          <Route path="/admin" element={<AdminAuth><AdminDashboard /></AdminAuth>} />
          <Route path="/admin/pedido/:id" element={<AdminAuth><OrderDetailPage /></AdminAuth>} />
          <Route path="/terminos" element={<Terminos />} />
          <Route path="/contacto" element={<Contacto />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes></Suspense></PageErrorBoundary>
      </div>
      {!isAdmin && <Footer />}
      {!isAdmin && <CartBubble />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}
