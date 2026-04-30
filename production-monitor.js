const https = require('https');
const http = require('http');
const fs = require('fs');

// Configuration
const HEALTH_URL = 'http://localhost:3000/api/health'; // Changed to localhost
const CHECK_INTERVAL = 60000; // 60 seconds
const LOG_FILE = 'production-monitor.log';

// Helper function to format bytes
function formatBytes(bytes) {
  return (bytes / 1024 / 1024).toFixed(2) + ' MB';
}

// Helper function to format timestamp
function formatTimestamp(date) {
  return date.toISOString();
}

// Log to file
function logToFile(message) {
  const timestamp = new Date().toISOString();
  fs.appendFileSync(LOG_FILE, `[${timestamp}] ${message}\n`);
}

// Check health endpoint
async function checkHealth() {
  return new Promise((resolve, reject) => {
    const protocol = HEALTH_URL.startsWith('https') ? https : http;
    protocol.get(HEALTH_URL, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve(json);
        } catch (e) {
          reject(new Error('Failed to parse JSON response'));
        }
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

// Main monitoring function
async function monitor() {
  const startTime = Date.now();
  
  try {
    const health = await checkHealth();
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    
    // Calculate true memory usage percentage
    const trueMemoryPercent = ((health.memory.heapUsed / health.memory.heapLimit) * 100).toFixed(2);
    
    // Determine status
    let status = health.status.toUpperCase();
    if (trueMemoryPercent > 90) {
      status = 'DEGRADED';
    }
    
    // Console output
    console.log('='.repeat(80));
    console.log(`[Check #${checkCount}] ${formatTimestamp(new Date())}`);
    console.log('='.repeat(80));
    console.log(`Elapsed: ${elapsed}s | Uptime: ${health.uptime.toFixed(1)}s`);
    console.log(`Status: ${status}`);
    console.log('');
    console.log('MEMORY:');
    console.log(`  Heap Used: ${formatBytes(health.memory.heapUsed)}`);
    console.log(`  Heap Total: ${formatBytes(health.memory.heapTotal)}`);
    console.log(`  Heap Limit: ${formatBytes(health.memory.heapLimit)}`);
    console.log(`  Usage: ${health.memory.percentUsed}% of current heap`);
    console.log(`  True Usage: ${trueMemoryPercent}% of heap limit`);
    console.log(`  RSS: ${formatBytes(health.memory.rss)}`);
    console.log('');
    console.log('DATABASE:');
    console.log(`  Connected: ${health.database.connected ? 'Yes' : 'No'}`);
    console.log(`  Pool Active: ${health.database.pool.active}`);
    console.log(`  Pool Idle: ${health.database.pool.idle}`);
    
    // Warnings
    if (trueMemoryPercent > 90) {
      console.log('');
      console.log('⚠️  WARNING: Memory usage above 90%');
    }
    
    if (health.database.pool.queued > 0) {
      console.log('');
      console.log(`⚠️  WARNING: ${health.database.pool.queued} queries queued`);
    }
    
    console.log('');
    
    // Log to file
    logToFile(`Status: ${status} | Memory: ${trueMemoryPercent}% | DB Pool: ${health.database.pool.active}/${health.database.pool.total} active`);
    
    checkCount++;
  } catch (error) {
    console.error('❌ Health check failed:', error.message);
    logToFile(`ERROR: ${error.message}`);
  }
}

// Start monitoring
let checkCount = 1;

console.log('='.repeat(80));
console.log('Production Memory Monitor');
console.log('='.repeat(80));
console.log(`Monitoring: ${HEALTH_URL}`);
console.log(`Interval: ${CHECK_INTERVAL / 1000} seconds`);
console.log(`Log file: ${LOG_FILE}`);
console.log('Press Ctrl+C to stop');
console.log('');

// Initial check
monitor();

// Schedule periodic checks
setInterval(monitor, CHECK_INTERVAL);

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n👋 Monitoring stopped');
  logToFile('Monitoring stopped');
  process.exit(0);
});
