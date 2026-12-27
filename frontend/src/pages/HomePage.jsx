import { useEffect } from "react";
import { useTheme } from "@core";
import DiscHome from "@features/main/discs/DiscHome.jsx";
import "./HomePage.css";

const HomePage = () => {
  const { theme } = useTheme();

  useEffect(() => {
    document.title = "Nuh Demir | Portfolio";
  }, []);

  return (
    <div className={`home theme-${theme}`}>
      <DiscHome />
    </div>
  );
};

export default HomePage;
