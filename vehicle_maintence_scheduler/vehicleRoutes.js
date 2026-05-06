const express = require('express');
const router  = express.Router();
const { getOptimalSchedule } = require('./schedulerService');
const { Log } = require('../logging_middleware');

/**
 * GET /api/vehicles/schedule
 * Returns the optimal maintenance schedule for every depot
 * using the 0/1 Knapsack (DP) algorithm.
 */
router.get('/schedule', async (req, res) => {
  Log('backend', 'info', 'router', 'GET /api/vehicles/schedule — request received');

  try {
    const schedule = await getOptimalSchedule();

    Log('backend', 'info', 'router', `GET /api/vehicles/schedule — returning ${schedule.length} depot schedules`);

    res.json({
      success: true,
      count: schedule.length,
      data: schedule,
    });
  } catch (error) {
    Log('backend', 'error', 'handler', `Vehicle schedule handler error: ${error.message}`);
    console.error('Vehicle schedule error:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to compute optimal schedule',
      details: error.message,
    });
  }
});

module.exports = router;
