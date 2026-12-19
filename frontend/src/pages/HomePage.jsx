import { useEffect, useState } from "react";
import { useTheme } from "@core";
import DiscHome from "@features/main/discs/DiscHome.jsx";
import "./HomePage.css";

const HomePage = () => {
  const { theme } = useTheme();
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    document.title = "Nuh Demir | Portfolio";
  }, []);

  return (
    <div className={`home theme-${theme}`}>
      <DiscHome onIsPlayingChange={setIsPlaying} />
    </div>
  );
};

export default HomePage;
