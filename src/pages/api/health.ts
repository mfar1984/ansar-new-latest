import type { NextApiRequest, NextApiResponse } from 'next';
import pool from '@/lib/db';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Check database connection
    await pool.query('SELECT 1 as test');
    
    // Get pool status - use type assertion for internal properties
    const poolInternal = pool.pool as any;
    const poolStatus = {
      total: pool.pool.config.connectionLimit,
      active: (poolInternal._allConnections?.length || 0) - (poolInternal._freeConnections?.length || 0),
      idle: poolInternal._freeConnections?.length || 0,
      queued: poolInternal._connectionQueue?.length || 0
    };

    // Get memory usage
    const memUsage = process.memoryUsage();
    const v8 = require('v8');
    const heapStats = v8.getHeapStatistics();
    const heapLimit = heapStats.heap_size_limit;
    
    const status = memUsage.heapUsed / heapLimit > 0.9 ? 'degraded' : 'healthy';
    
    return res.status(200).json({
      status,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      database: {
        connected: true,
        pool: poolStatus
      },
      memory: {
        heapUsed: memUsage.heapUsed,
        heapTotal: memUsage.heapTotal,
        heapLimit: heapLimit,
        rss: memUsage.rss,
        external: memUsage.external,
        percentUsed: Math.round((memUsage.heapUsed / memUsage.heapTotal) * 100)
      },
      process: {
        pid: process.pid,
        uptime: process.uptime(),
        nodeVersion: process.version
      }
    });
  } catch (error: any) {
    return res.status(500).json({
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
}
