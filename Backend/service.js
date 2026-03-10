require("dotenv").config();

// Prevent Puppeteer lockfile cleanup errors from crashing the server
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Rejection:", reason);
});

const app = require("./src/app");
const pool = require("./src/config/database");

const PORT = process.env.PORT || 3000;

// Connect database first
pool.connect()
  .then(() => {
    console.log("Database connected successfully");

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Database connection failed:", err);
    process.exit(1);
  });
