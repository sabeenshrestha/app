// Performance monitoring for Next.js startup
const { performance } = require('perf_hooks');

const originalRequire = require;
const requireTimes = new Map();

require = function(id) {
  const start = performance.now();
  const result = originalRequire.apply(this, arguments);
  const end = performance.now();
  
  const time = end - start;
  if (time > 10) { // Only log requires that take more than 10ms
    requireTimes.set(id, time);
    console.log(`Slow require: ${id} took ${time.toFixed(2)}ms`);
  }
  
  return result;
};

// Log top slow requires on exit
process.on('exit', () => {
  console.log('\n--- Top 10 Slowest Requires ---');
  const sorted = Array.from(requireTimes.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  
  sorted.forEach(([module, time]) => {
    console.log(`${time.toFixed(2)}ms - ${module}`);
  });
});