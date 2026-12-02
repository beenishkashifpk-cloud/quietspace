/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F7F6F2",
        surface: "#FFFFFF",
        ink: {
          primary: "#202124",
          secondary: "#747780",
        },
        accent: {
          DEFAULT: "#7566D8",
          hover: "#6353C7",
        },
        status: {
          success: "#23865B",
          warning: "#E5A33A",
          error: "#D94B4B",
        },
      },
      fontFamily: {
        sans: ['"Inter"', "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};
