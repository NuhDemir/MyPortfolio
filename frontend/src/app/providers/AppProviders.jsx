import { ThemeProvider, UserRoleProvider } from "@core";

export const AppProviders = ({ children }) => (
  <ThemeProvider>
    <UserRoleProvider>{children}</UserRoleProvider>
  </ThemeProvider>
);

export default AppProviders;
