/**
 * 0/1 Knapsack Problem — Dynamic Programming (Optimized)
 *
 * @param {number}   capacity  - Maximum mechanic-hours available at the depot
 * @param {Array}    tasks     - Array of { taskId, duration, impact }
 * @returns {{ selectedTasks: Array, totalDuration: number, totalImpact: number }}
 */
function knapsack(capacity, tasks) {
  const n = tasks.length;

  // Edge cases
  if (n === 0 || capacity <= 0) {
    return { selectedTasks: [], totalDuration: 0, totalImpact: 0 };
  }

  // Build DP table  —  dp[i][w] = max impact using first i items with capacity w
  const dp = Array.from({ length: n + 1 }, () =>
    new Array(capacity + 1).fill(0)
  );

  for (let i = 1; i <= n; i++) {
    const { duration, impact } = tasks[i - 1];
    for (let w = 0; w <= capacity; w++) {
      if (duration <= w) {
        dp[i][w] = Math.max(dp[i - 1][w], dp[i - 1][w - duration] + impact);
      } else {
        dp[i][w] = dp[i - 1][w];
      }
    }
  }

  // Backtrack to find selected tasks
  const selectedTasks = [];
  let w = capacity;
  for (let i = n; i > 0; i--) {
    if (dp[i][w] !== dp[i - 1][w]) {
      selectedTasks.push(tasks[i - 1]);
      w -= tasks[i - 1].duration;
    }
  }

  selectedTasks.reverse(); // maintain original order

  const totalDuration = selectedTasks.reduce((s, t) => s + t.duration, 0);
  const totalImpact   = selectedTasks.reduce((s, t) => s + t.impact, 0);

  return { selectedTasks, totalDuration, totalImpact };
}

module.exports = { knapsack };
