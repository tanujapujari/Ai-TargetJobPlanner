import { createBrowserRouter, Navigate } from "react-router";
import Login from "./features/auth/pages/Login";
import Register from "./features/auth/pages/Register";
import Protected from "./features/auth/components/Protected";
import PublicOnly from "./features/auth/components/PublicOnly";
import Home from "./features/interview/pages/Home";
import Interview from "./features/interview/pages/Interview";
export const router = createBrowserRouter([
  // Root always redirects to login
  {
    path: "/",
    element: <Navigate to="/login" replace />,
  },
  {
    // Login always shows — no auth redirect
    path: "/login",
    element: <Login />,
  },
  {
    path: "/register",
    element: (
      <PublicOnly>
        <Register />
      </PublicOnly>
    ),
  },
  {
    path: "/home",
    element: (
      <Protected>
        <Home />
      </Protected>
    ),
  },
  {
    path: "/interview/:interviewId",
    element: (
      <Protected>
        <Interview />
      </Protected>
    ),
  },
  // Catch-all: redirect unknown paths to login
  {
    path: "*",
    element: <Navigate to="/login" replace />,
  },
]);
