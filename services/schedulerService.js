const axios = require('axios');
const { knapsack } = require('../utils/knapsack');

const DEPOT_API        = process.env.DEPOT_API;
const VEHICLE_API      = process.env.VEHICLE_API;

/**
 * Fetch depots and vehicles from external APIs, then run the
 * 0/1 knapsack algorithm for every depot to maximise impact.
 *
 * @returns {Array} — one result object per depot
 */
async function getOptimalSchedule() {
  try {
    // Fetch data concurrently
    const [depotRes, vehicleRes] = await Promise.all([
      axios.get(DEPOT_API, { headers: { 'access-code': process.env.ACCESS_CODE || 'PTBMmQ' } }),
      axios.get(VEHICLE_API, { headers: { 'access-code': process.env.ACCESS_CODE || 'PTBMmQ' } }),
    ]);

    const depots   = depotRes.data;
    const vehicles = vehicleRes.data;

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

      const { selectedTasks, totalDuration, totalImpact } = knapsack(
        mechanicHours,
        tasks
      );

      return {
        depotId,
        selectedTasks,
        totalDuration,
        totalImpact,
      };
    });

    return results;
  } catch (error) {
    console.error('Scheduler service error:', error.message);
    throw error;
  }
}

module.exports = { getOptimalSchedule };
