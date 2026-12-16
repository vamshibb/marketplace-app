import { Outlet } from "react-router-dom";
import { SuspendedAccountBanner } from "../../features/auth/components/SuspendedAccountBanner";

import { Container } from "../../shared/layout/Container";
import { Header } from "../../shared/layout/Header";

export const AppLayout = () => (
  <div className="flex min-h-screen flex-col">
    <Header />
    <SuspendedAccountBanner />
    <main className="flex-1 has-[[data-page=product-details]]:bg-slate-50 [&>div:has([data-page=product-details])]:py-3">
      <Container>
        <Outlet />
      </Container>
    </main>
  </div>
);
