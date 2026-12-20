import { Navigate, Outlet } from "react-router-dom";
import { readStoredUser } from "../auth/authStorage.js";
import { adminPath } from "./adminPaths.js";

/**
 * Oturum özeti (role) localStorage'dan okunur; gerçek doğrulama backend'de
 * HttpOnly cookie ile yapılır — özet yanlışsa API çağrıları 401 verir ve
 * axiosClient login'e yönlendirir.
 */
const userHasAccess = (user, allowedRoles) => {
  if (!user?._id) {
    return false;
  }

  if (!allowedRoles?.length) {
    return true;
  }

  return allowedRoles.includes(user.role);
};

const ProtectedRoute = ({ allowedRoles = [], redirectTo = adminPath("login") }) => {
  const user = readStoredUser();

  if (userHasAccess(user, allowedRoles)) {
    return <Outlet />;
  }

  return <Navigate to={redirectTo} replace />;
};

export default ProtectedRoute;
