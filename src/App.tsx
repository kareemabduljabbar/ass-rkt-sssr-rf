import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { AuthProvider } from '@/state/AuthContext';
import { CompareProvider } from '@/state/CompareContext';
import { ToastProvider } from '@/state/ToastContext';
import { AccountPage } from '@/pages/AccountPage';
import { CatalogPage } from '@/pages/CatalogPage';
import { CollectionDetailPage } from '@/pages/CollectionDetailPage';
import { CollectionsPage } from '@/pages/CollectionsPage';
import { ComparePage } from '@/pages/ComparePage';
import { FavoritesPage } from '@/pages/FavoritesPage';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { ProductPage } from '@/pages/ProductPage';
import { ReferenceDetailPage } from '@/pages/ReferenceDetailPage';
import { ReferencesPage } from '@/pages/ReferencesPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ServicePage } from '@/pages/ServicePage';
import { TimelinePage } from '@/pages/TimelinePage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CompareProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Navigate to="/catalog" replace />} />
                <Route path="catalog" element={<CatalogPage />} />
                <Route path="catalog/:id" element={<ProductPage />} />
                <Route path="compare" element={<ComparePage />} />
                <Route path="timeline" element={<TimelinePage />} />
                <Route path="references" element={<Navigate to="/references/organizations" replace />} />
                <Route path="references/:type" element={<ReferencesPage />} />
                <Route path="references/:type/:id" element={<ReferenceDetailPage />} />
                <Route path="collections" element={<CollectionsPage />} />
                <Route path="collections/:id" element={<CollectionDetailPage />} />
                <Route path="favorites" element={<FavoritesPage />} />
                <Route path="login" element={<LoginPage />} />
                <Route path="register" element={<RegisterPage />} />
                <Route path="account" element={<AccountPage />} />
                <Route path="service" element={<ServicePage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </CompareProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
