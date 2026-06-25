import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1f2933",
        mist: "#f5f7fb",
        line: "#d8dee9",
        pine: "#176b5d",
        coral: "#b75542"
      }
    }
  },
  plugins: []
};

export default config;
