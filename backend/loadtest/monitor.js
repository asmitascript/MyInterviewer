import os from "node:os";

const systemTimes = () =>
  os.cpus().reduce(
    (a, c) => {
      const t = c.times;
      a.idle += t.idle;
      a.total += t.user + t.nice + t.sys + t.idle + t.irq;
      return a;
    },
    { idle: 0, total: 0 }
  );

export const createMonitor = (intervalMs = 1000) => {
  let timer;
  let samples = [];
  let lastCpu, lastTime, lastSys;

  const start = () => {
    samples = [];
    lastCpu = process.cpuUsage();
    lastTime = process.hrtime.bigint();
    lastSys = systemTimes();

    timer = setInterval(() => {
      const cpuDiff = process.cpuUsage(lastCpu);
      const now = process.hrtime.bigint();
      const wallMicros = Number(now - lastTime) / 1000;
      const sys = systemTimes();
      const dTotal = sys.total - lastSys.total;
      const dIdle = sys.idle - lastSys.idle;
      const mem = process.memoryUsage();

      samples.push({
        processCpu: ((cpuDiff.user + cpuDiff.system) / wallMicros) * 100,
        systemCpu: dTotal ? (1 - dIdle / dTotal) * 100 : 0,
        rssMb: mem.rss / 1048576,
        heapMb: mem.heapUsed / 1048576,
      });

      lastCpu = process.cpuUsage();
      lastTime = now;
      lastSys = sys;
    }, intervalMs);
  };

  const stop = () => {
    clearInterval(timer);
    return samples;
  };

  return { start, stop };
};

const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
const max = (arr) => (arr.length ? Math.max(...arr) : 0);

export const summarize = (samples) => ({
  samples: samples.length,
  "avg proc CPU %": +avg(samples.map((s) => s.processCpu)).toFixed(1),
  "peak proc CPU %": +max(samples.map((s) => s.processCpu)).toFixed(1),
  "avg system CPU %": +avg(samples.map((s) => s.systemCpu)).toFixed(1),
  "peak system CPU %": +max(samples.map((s) => s.systemCpu)).toFixed(1),
  "start RSS MB": samples.length ? +samples[0].rssMb.toFixed(0) : 0,
  "peak RSS MB": +max(samples.map((s) => s.rssMb)).toFixed(0),
  "peak heap MB": +max(samples.map((s) => s.heapMb)).toFixed(0),
});