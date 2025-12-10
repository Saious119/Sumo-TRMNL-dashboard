require("dotenv").config();
const express = require("express");
const db = require("./db");
const app = express();

const PORT = process.env.PORT || 3000;

// Test mode - set TEST_DATE in .env to simulate a specific date
// Format: YYYY-MM-DD (e.g., 2025-11-13)
const TEST_DATE = process.env.TEST_DATE || null;

function getCurrentDate() {
  if (TEST_DATE) {
    console.log(`Using test date: ${TEST_DATE}`);
    return new Date(TEST_DATE);
  }
  return new Date();
}

app.get("/data", async (req, res) => {
  try {
    const currentBashoData = await currentBasho();
    if (currentBashoData.success && currentBashoData.isActive) {
      const bashoData = await getBashoData(currentBashoData);
      res.json({
        success: true,
        basho: currentBashoData.basho,
        apiData: bashoData,
      });
    } else {
      res.json({
        success: true,
        isActive: false,
        message: "No active basho found",
      });
    }
  } catch (error) {
    console.error("Error fetching data:", error);
    res.status(500).json({
      success: false,
      error: "Database query failed",
    });
  }
});

async function currentBasho() {
  try {
    const testDateParam = TEST_DATE ? `'${TEST_DATE}'::DATE` : "CURRENT_DATE";
    const result = await db.query(
      `SELECT
         *,
         ${testDateParam} - start_date AS days_since_start,
         end_date - ${testDateParam} AS days_remaining
       FROM basho
       WHERE ${testDateParam} >= start_date
         AND ${testDateParam} <= end_date
       LIMIT 1`,
    );

    if (result.rows.length > 0) {
      return {
        success: true,
        isActive: true,
        basho: result.rows[0],
      };
    } else {
      return {
        success: true,
        isActive: false,
        basho: null,
      };
    }
  } catch (error) {
    console.error("Error fetching current basho:", error);
    return {
      success: false,
      error: "Database query failed",
    };
  }
}

async function getBashoData(bashoData) {
  const today = getCurrentDate();
  const yyyymm = today.toISOString().slice(0, 7).replace("-", "");
  console.log("Year-Month:", yyyymm);
  const bashoStartDate = new Date(bashoData.basho.start_date);
  const daysSinceStart = Math.floor(
    (today - bashoStartDate) / (1000 * 60 * 60 * 24),
  );
  console.log("Days since start:", daysSinceStart);
  const url = `https://www.sumo-api.com/api/basho/${yyyymm}/torikumi/makuuchi/${daysSinceStart}`;
  console.log("Fetching URL:", url);

  try {
    const response = await fetch(url);
    const bashoStats = await response.json();
    console.log("Basho stats received");
    return bashoStats;
  } catch (error) {
    console.error("Error fetching basho stats:", error);
    return null;
  }
}

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
