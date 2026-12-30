import LanguageProvider from "./context/LanguageProvider.jsx";
import { MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./styles/Controls.css";
import { AuthProvider } from "./context/AuthProvider.jsx";
import ThemeProvider from "./context/ThemeProvider.jsx";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider>
      <ThemeProvider>
        <LanguageProvider>
          <MotionConfig reducedMotion="user"><App /></MotionConfig>
        </LanguageProvider>
      </ThemeProvider>
    </AuthProvider>
  </StrictMode>,
);
