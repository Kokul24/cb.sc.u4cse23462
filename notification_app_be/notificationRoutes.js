const express      = require('express');
const router       = express.Router();
const axios        = require('axios');
const Notification = require('./models/Notification');
const { Log }      = require('../logging_middleware');

// ── Hardcoded Notification API endpoint ─────────────────────────────────
const NOTIFICATION_API = 'http://20.207.122.201/evaluation-service/notifications';

// ── Priority weights (higher = more important) ─────────────────────────
const PRIORITY_MAP = {
  Placement: 3,
  Result:    2,
  Event:     1,
};

// ════════════════════════════════════════════════════════════════════════
//  GET /api/notifications/all
//  Fetch notifications from external API, upsert into MongoDB,
//  then return with pagination support.
// ════════════════════════════════════════════════════════════════════════
router.get('/all', async (req, res) => {
  Log('backend', 'info', 'router', 'GET /api/notifications/all — request received');

  try {
    // ── 1. Fetch from external API ──────────────────────────────────
    Log('backend', 'info', 'handler', `Fetching notifications from external API: ${NOTIFICATION_API}`);
    const { data: externalNotifications } = await axios.get(NOTIFICATION_API, {
      headers: { 'access-code': process.env.ACCESS_CODE || 'PTBMmQ' }
    });

    Log('backend', 'info', 'handler', `Received ${externalNotifications ? externalNotifications.length : 0} notifications from external API`);

    // ── 2. Upsert into MongoDB ──────────────────────────────────────
    if (externalNotifications && externalNotifications.length > 0) {
      const bulkOps = externalNotifications.map((n) => ({
        updateOne: {
          filter: { notificationId: String(n.ID || n.id || n.notificationId) },
          update: {
            $setOnInsert: {
              notificationId: String(n.ID || n.id || n.notificationId),
              type:           n.Type      || n.type,
              message:        n.Message   || n.message,
              timestamp:      n.Timestamp || n.timestamp || new Date(),
              isRead:         false,
            },
          },
          upsert: true,
        },
      }));
      await Notification.bulkWrite(bulkOps);
      Log('backend', 'info', 'db', `Upserted ${bulkOps.length} notifications into MongoDB`);
    }

    // ── 3. Paginated read (uses compound index) ─────────────────────
    const page  = Math.max(parseInt(req.query.page)  || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const skip  = (page - 1) * limit;

    const filter = {};
    if (req.query.studentId) filter.studentId = req.query.studentId;
    if (req.query.isRead !== undefined) filter.isRead = req.query.isRead === 'true';

    const [notifications, total] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
    ]);

    Log('backend', 'info', 'handler', `Returning page ${page} with ${notifications.length} notifications (total: ${total})`);

    res.json({
      success:     true,
      page,
      limit,
      totalPages:  Math.ceil(total / limit),
      totalCount:  total,
      data:        notifications,
    });
  } catch (error) {
    Log('backend', 'error', 'handler', `Notification fetch error: ${error.message}`);
    console.error('Notification fetch error:', error.message);
    res.status(500).json({
      success: false,
      error:   'Failed to fetch notifications',
      details: error.message,
    });
  }
});

// ════════════════════════════════════════════════════════════════════════
//  GET /api/notifications/priority
//  Top 10 notifications sorted by:
//    1. Type priority  (Placement > Result > Event)
//    2. Newer first
// ════════════════════════════════════════════════════════════════════════
router.get('/priority', async (req, res) => {
  Log('backend', 'info', 'router', 'GET /api/notifications/priority — request received');

  try {
    // Fetch from external API & upsert (keeps data fresh)
    Log('backend', 'info', 'handler', `Refreshing notifications from external API: ${NOTIFICATION_API}`);
    const { data: externalNotifications } = await axios.get(NOTIFICATION_API, {
      headers: { 'access-code': process.env.ACCESS_CODE || 'PTBMmQ' }
    });

    if (externalNotifications && externalNotifications.length > 0) {
      const bulkOps = externalNotifications.map((n) => ({
        updateOne: {
          filter: { notificationId: String(n.ID || n.id || n.notificationId) },
          update: {
            $setOnInsert: {
              notificationId: String(n.ID || n.id || n.notificationId),
              type:           n.Type      || n.type,
              message:        n.Message   || n.message,
              timestamp:      n.Timestamp || n.timestamp || new Date(),
              isRead:         false,
            },
          },
          upsert: true,
        },
      }));
      await Notification.bulkWrite(bulkOps);
      Log('backend', 'info', 'db', `Upserted ${bulkOps.length} notifications for priority refresh`);
    }

    // MongoDB aggregation: add priority weight, sort, limit 10
    const top10 = await Notification.aggregate([
      {
        $addFields: {
          priorityWeight: {
            $switch: {
              branches: [
                { case: { $eq: ['$type', 'Placement'] }, then: 3 },
                { case: { $eq: ['$type', 'Result'] },    then: 2 },
                { case: { $eq: ['$type', 'Event'] },     then: 1 },
              ],
              default: 0,
            },
          },
        },
      },
      { $sort: { priorityWeight: -1, timestamp: -1 } },
      { $limit: 10 },
      { $project: { priorityWeight: 0 } },
    ]);

    Log('backend', 'info', 'handler', `Returning ${top10.length} priority notifications (Placement > Result > Event)`);

    res.json({
      success: true,
      count:   top10.length,
      data:    top10,
    });
  } catch (error) {
    Log('backend', 'error', 'handler', `Priority notifications error: ${error.message}`);
    console.error('Priority notifications error:', error.message);
    res.status(500).json({
      success: false,
      error:   'Failed to fetch priority notifications',
      details: error.message,
    });
  }
});

// ════════════════════════════════════════════════════════════════════════
//  POST /api/notifications/mass-send
//  Simulates sending a notification to 50,000 users asynchronously
//  using chunked queue processing (non-blocking).
// ════════════════════════════════════════════════════════════════════════
router.post('/mass-send', async (req, res) => {
  const { message, type } = req.body;

  Log('backend', 'info', 'router', `POST /api/notifications/mass-send — type="${type}", message="${message}"`);

  if (!message || !type) {
    Log('backend', 'warn', 'handler', 'Mass-send rejected: missing message or type in request body');
    return res.status(400).json({
      success: false,
      error:   'message and type are required',
    });
  }

  const TOTAL_USERS  = 50000;
  const BATCH_SIZE   = 1000;
  const jobId        = `job_${Date.now()}`;

  Log('backend', 'info', 'handler', `Mass-send job ${jobId} queued for ${TOTAL_USERS} users`);

  // Respond immediately — processing happens in background
  res.status(202).json({
    success: true,
    message: `Mass notification queued for ${TOTAL_USERS} users`,
    jobId,
    status:  'processing',
  });

  // ── Async queue simulation (non-blocking) ─────────────────────────
  (async () => {
    Log('backend', 'info', 'handler', `[MassSend] Job ${jobId} started — sending to ${TOTAL_USERS} users in batches of ${BATCH_SIZE}`);
    let sent = 0;

    for (let offset = 0; offset < TOTAL_USERS; offset += BATCH_SIZE) {
      const batchEnd = Math.min(offset + BATCH_SIZE, TOTAL_USERS);

      // Simulate I/O delay per batch (e.g. email / push gateway)
      await new Promise((resolve) => setTimeout(resolve, 10));

      sent += batchEnd - offset;
      Log('backend', 'debug', 'handler', `[MassSend] Job ${jobId} — batch sent: ${sent}/${TOTAL_USERS}`);
    }

    Log('backend', 'info', 'handler', `[MassSend] Job ${jobId} COMPLETED — ${sent} users notified successfully`);
  })().catch((err) => {
    Log('backend', 'fatal', 'handler', `[MassSend] Job ${jobId} FAILED: ${err.message}`);
    console.error(`[MassSend] Job ${jobId} FAILED:`, err.message);
  });
});

module.exports = router;
