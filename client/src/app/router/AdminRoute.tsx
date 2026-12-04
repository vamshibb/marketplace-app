import { Link, Outlet } from "react-router-dom";

import {
  LOGIN_REQUIRED_MESSAGE,
  useAuthStore,
  useCurrentUserQuery,
} from "../../features/auth";

export const AdminRoute = () => {
  const token = useAuthStore((state) => state.token);
  const { data: user, isLoading } = useCurrentUserQuery();

  if (!token) {
    return (
      <section className="space-y-4 py-6">
        <p role="alert">{LOGIN_REQUIRED_MESSAGE}</p>

        <Link
          to="/products"
          className="text-blue-600 underline"
        >
          Back to products
        </Link>
      </section>
    );
  }

  if (isLoading) {
    return <p>Loading...</p>;
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <section className="space-y-4 py-6">
        <p role="alert">
          You are not authorized to access this page.
        </p>

        <Link
          to="/products"
          className="text-blue-600 underline"
        >
          Back to products
        </Link>
      </section>
    );
  }

  return <Outlet />;
};