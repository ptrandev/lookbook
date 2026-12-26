import { Navigate, Route, Routes } from 'react-router';
import { Layout } from './components/Layout.tsx';
import { AvatarProvider } from './store/AvatarContext.tsx';
import { ClosetProvider } from './store/ClosetContext.tsx';
import { OutfitProvider } from './store/OutfitContext.tsx';
import { SpecsProvider } from './store/SpecsContext.tsx';
import { ActivityView } from './views/ActivityView.tsx';
import { AvatarView } from './views/AvatarView.tsx';
import { ClosetView } from './views/ClosetView.tsx';
import { LoginView } from './views/LoginView.tsx';
import { LooksView } from './views/LooksView.tsx';
import { WishlistView } from './views/WishlistView.tsx';

function Home() {
  return (
    <ClosetProvider>
      <OutfitProvider>
        <AvatarProvider>
          <SpecsProvider>
            <Layout />
          </SpecsProvider>
        </AvatarProvider>
      </OutfitProvider>
    </ClosetProvider>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginView />} />
      <Route element={<Home />}>
        <Route path="/closet" element={<ClosetView />} />
        <Route path="/wishlist" element={<WishlistView />} />
        <Route path="/looks" element={<LooksView />} />
        <Route path="/activity" element={<ActivityView />} />
        {/* Small screens show only the outfit here. Large screens show the closet next to it. */}
        <Route path="/outfit" element={<ClosetView />} />
        <Route path="/avatar" element={<AvatarView />} />
        <Route path="*" element={<Navigate to="/closet" replace />} />
      </Route>
    </Routes>
  );
}
