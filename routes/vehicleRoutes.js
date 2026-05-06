const express = require('express');
const router  = express.Router();
const { getOptimalSchedule } = require('../services/schedulerService');

/**
 * GET /api/vehicles/schedule
 * Returns the optimal maintenance schedule for every depot
 * using the 0/1 Knapsack (DP) algorithm.
 */
router.get('/schedule', async (req, res) => {
  try {
    const schedule = await getOptimalSchedule();
    res.json({
      success: true,
      count: schedule.length,
      data: schedule,
    });
  } catch (error) {
    console.error('Vehicle schedule error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to compute optimal schedule',
      details: error.message,
    });
  }
});

module.exports = router;
