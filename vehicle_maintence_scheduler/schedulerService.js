const axios = require('axios');
const { knapsack } = require('./knapsack');
const { Log } = require('../logging_middleware');

// ── Hardcoded API endpoints ─────────────────────────────────────────────
const DEPOT_API   = 'http://20.207.122.201/evaluation-service/depots';
const VEHICLE_API = 'http://20.207.122.201/evaluation-service/vehicles';

/**
 * Fetch depots and vehicles from external APIs, then run the
 * 0/1 knapsack algorithm for every depot to maximise impact.
 *
 * @returns {Array} — one result object per depot
 */
async function getOptimalSchedule() {
  try {
    Log('backend', 'info', 'scheduler', `Fetching depots from ${DEPOT_API} and vehicles from ${VEHICLE_API}`);

    // Fetch data concurrently
    const [depotRes, vehicleRes] = await Promise.all([
      axios.get(DEPOT_API, { headers: { 'access-code': process.env.ACCESS_CODE || 'PTBMmQ' } }),
      axios.get(VEHICLE_API, { headers: { 'access-code': process.env.ACCESS_CODE || 'PTBMmQ' } }),
    ]);

    const depots   = depotRes.data;
    const vehicles = vehicleRes.data;

    Log('backend', 'info', 'scheduler', `Received ${depots.length} depots and ${vehicles.length} vehicles from external APIs`);

    // Normalise vehicle fields (API may use different casing)
    const tasks = vehicles.map((v) => ({
      taskId:   v.TaskID   || v.taskId   || v.taskID,
      duration: Number(v.Duration || v.duration),
      impact:   Number(v.Impact   || v.impact),
    }));

    // Run knapsack for each depot
    const results = depots.map((depot) => {
      const depotId       = depot.ID        || depot.depotId || depot.id;
      const mechanicHours = Number(depot.MechanicHours || depot.mechanicHours);

      Log('backend', 'info', 'scheduler', `Running knapsack for depot ${depotId} with ${mechanicHours} mechanic-hours`);

      const { selectedTasks, totalDuration, totalImpact } = knapsack(
        mechanicHours,
        tasks
      );

      Log('backend', 'info', 'scheduler', `Depot ${depotId}: selected ${selectedTasks.length} tasks, totalImpact=${totalImpact}`);

      return {
        depotId,
        selectedTasks,
        totalDuration,
        totalImpact,
      };
    });

    Log('backend', 'info', 'scheduler', `Optimal schedule computed for ${results.length} depots`);
    return results;
  } catch (error) {
    Log('backend', 'error', 'scheduler', `Scheduler service error: ${error.message}`);
    console.error('Scheduler service error:', error.message);
    throw error;
  }
}

module.exports = { getOptimalSchedule };
