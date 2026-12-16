/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        background: "#FAF7FF",
        foreground: "#171321",
        primary: {
          DEFAULT: "#4A17D6",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#FFE9DE",
          foreground: "#8C3B18",
        },
        accent: {
          DEFAULT: "#B5FCEB",
          foreground: "#0B5C4E",
        },
        muted: {
          DEFAULT: "#F4F0FA",
          foreground: "#625D70",
        },
        success: {
          DEFAULT: "#0E584A",
          foreground: "#FFFFFF",
        },
        destructive: {
          DEFAULT: "#C61020",
          foreground: "#FFFFFF",
        },
        border: "#E6DDF5",
      },
    },
  },
  plugins: [],
};
