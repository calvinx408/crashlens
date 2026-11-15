import React, { useEffect, useState } from 'react';
import { fetchSystemInfo, PerfSample, SystemInfo } from '../api';

interface HardwareCardProps {
  samples: PerfSample[];
}

// Simple, explainable rules based on the samples on screen (about the last 10 minutes).
function upgradeHints(sys: SystemInfo, samples: PerfSample[]): string[] {
  if (samples.length < 5) return ['Collecting usage data. Hints appear after a minute or two.'];
  const avg = (k: keyof PerfSample) => samples.reduce((a, s) => a + (Number(s[k]) || 0), 0) / samples.length;
  const peak = (k: keyof PerfSample) => Math.max(...samples.map((s) => Number(s[k]) || 0));
  const hints: string[] = [];

  // RAM
  const memPeak = peak('memUsedPct');
  const ram = sys.memory.totalGB;
  const sticks = sys.memory.sticks.length;
  if (memPeak >= 85) {
    const target = ram <= 16 ? 32 : ram <= 32 ? 64 : null;
    const slotNote =
      sys.memory.slotsTotal && sticks >= sys.memory.slotsTotal
        ? ` All ${sys.memory.slotsTotal} slots are full, so upgrading means replacing sticks.`
        : sys.memory.slotsTotal
          ? ` ${sticks} of ${sys.memory.slotsTotal} slots are used, so you may be able to add a stick.`
          : '';
    hints.push(
      `RAM is the bottleneck: memory peaked at ${memPeak.toFixed(0)}% of ${ram} GB.` +
        (target ? ` Going to ${target} GB is the most likely fix.` : ' Consider adding more RAM.') +
        slotNote
    );
  } else {
    hints.push(`RAM is fine for this period: peak ${memPeak.toFixed(0)}% of ${ram} GB. More RAM would not help much.`);
  }

  // CPU
  const cpuAvg = avg('cpuPct');
  const cpuPeak = peak('cpuPct');
  if (cpuAvg >= 60) {
    hints.push(`CPU is busy most of the time (average ${cpuAvg.toFixed(0)}%). A faster or higher-core CPU would help, but check the top CPU processes first.`);
  } else if (cpuPeak >= 90) {
    hints.push(`CPU spikes to ${cpuPeak.toFixed(0)}% but averages ${cpuAvg.toFixed(0)}%. Short spikes usually come from one program, so a CPU upgrade is unlikely to be the fix.`);
  } else {
    hints.push(`CPU is not the bottleneck: average ${cpuAvg.toFixed(0)}%, peak ${cpuPeak.toFixed(0)}%.`);
  }

  // Disk
  const diskAvg = avg('diskBusyPct');
  if (diskAvg >= 40) {
    hints.push(`The disk is busy on average (${diskAvg.toFixed(0)}%). If it is a hard drive (HDD), replacing it with an SSD is usually the biggest speedup.`);
  } else {
    hints.push(`Disk is not the bottleneck: average busy ${diskAvg.toFixed(0)}%.`);
  }

  return hints;
}

const HardwareCard: React.FC<HardwareCardProps> = ({ samples }) => {
  const [sys, setSys] = useState<SystemInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSystemInfo()
      .then(setSys)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  if (error) {
    return <div className="hardware-card muted small">Hardware info unavailable: {error}</div>;
  }
  if (!sys) {
    return <div className="hardware-card muted small">Reading hardware info…</div>;
  }

  return (
    <div className="hardware-card">
      <h4>Your hardware and upgrade hints</h4>
      <div className="hw-grid">
        <div>
          <div className="hw-label">CPU</div>
          <div>{sys.cpu.name}</div>
          <div className="muted small">
            {sys.cpu.cores} cores, {sys.cpu.threads} threads, up to {(sys.cpu.maxMHz / 1000).toFixed(2)} GHz
          </div>
        </div>
        <div>
          <div className="hw-label">Memory (RAM)</div>
          <div>{sys.memory.totalGB} GB total</div>
          <div className="muted small">
            {sys.memory.sticks.length
              ? sys.memory.sticks.map((s) => `${s.gb} GB ${s.type} @ ${s.speed} MHz`).join(' + ')
              : 'Stick details unavailable'}
            {sys.memory.slotsTotal ? ` · ${sys.memory.sticks.length} of ${sys.memory.slotsTotal} slots used` : ''}
            {sys.memory.maxGB ? ` · max supported ${sys.memory.maxGB} GB` : ''}
          </div>
        </div>
        <div>
          <div className="hw-label">Graphics</div>
          {sys.gpus.map((g) => (
            <div key={g.name}>
              {g.name}
            </div>
          ))}
        </div>
        <div>
          <div className="hw-label">Disks</div>
          {sys.disks.map((d, i) => (
            <div key={`${d.model}-${i}`}>
              {d.model} <span className="muted small">({d.sizeGB} GB)</span>
            </div>
          ))}
        </div>
      </div>

      <div className="hw-hints">
        <div className="hw-label">What the last 10 minutes say</div>
        <ul>
          {upgradeHints(sys, samples).map((h, i) => (
            <li key={i}>{h}</li>
          ))}
        </ul>
        <p className="muted small">
          These are rules of thumb from your recent usage, not a guarantee. Check your motherboard manual or
          the manufacturer's site before buying parts.
        </p>
      </div>
    </div>
  );
};

export default HardwareCard;
