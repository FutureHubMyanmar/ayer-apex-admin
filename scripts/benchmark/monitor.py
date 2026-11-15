"""Optional Linux application-server sampler. Run separately from the load generator."""
import argparse
import csv
import os
import shutil
import time
from datetime import datetime, timezone


def sample(previous=None):
    fields = [int(v) for v in open('/proc/stat').readline().split()[1:9]]
    total, idle = sum(fields), fields[3] + fields[4]
    cpu = None
    if previous and total > previous[0]:
        cpu = 100 * (1 - (idle - previous[1]) / (total - previous[0]))
    memory = {}
    for line in open('/proc/meminfo'):
        key, val = line.split(':', 1)
        memory[key] = int(val.strip().split()[0])
    used = 100 * (1 - memory['MemAvailable'] / memory['MemTotal'])
    disk = shutil.disk_usage('/')
    return {'timestamp': datetime.now(timezone.utc).isoformat(), 'cpu_percent': cpu,
            'memory_percent': used, 'memory_used_mb': (memory['MemTotal'] - memory['MemAvailable']) / 1024,
            'load_1m': os.getloadavg()[0], 'disk_used_percent': disk.used / disk.total * 100}, (total, idle)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', default='server-metrics.csv')
    parser.add_argument('--interval', type=float, default=5)
    args = parser.parse_args()
    if args.interval < 0.1:
        parser.error('interval must be >= 0.1')
    previous = None
    with open(args.output, 'w', newline='', encoding='utf-8') as output:
        row, previous = sample(previous)
        writer = csv.DictWriter(output, fieldnames=list(row))
        writer.writeheader()
        try:
            while True:
                writer.writerow(row)
                output.flush()
                time.sleep(args.interval)
                row, previous = sample(previous)
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
