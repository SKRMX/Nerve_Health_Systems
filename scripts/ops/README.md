# NERVE operational monitoring

The production health monitor runs read-only on the VPS, every five minutes.

Tracked files:
- `scripts/ops/nerve-production-monitor.sh`: HTTPS and loopback clinical API health, current public marketing copy and sign-up link, PostgreSQL readiness, clinical and marketing PM2 processes, Nginx, backup timer, disk and memory thresholds, and freshness of the latest clinical PostgreSQL backup.
- `deployment/systemd/nerve-production-monitor.service` and `deployment/systemd/nerve-production-monitor.timer`: systemd unit and timer.

Installed paths on the VPS:
- `/usr/local/sbin/nerve-production-monitor`
- `/etc/systemd/system/nerve-production-monitor.service`
- `/etc/systemd/system/nerve-production-monitor.timer`

Safe checks (read-only):
- `systemctl status nerve-production-monitor.timer`
- `systemctl show nerve-production-monitor.service -p Result -p ExecMainStatus`
- `journalctl -t nerve-production-monitor --since today --no-pager`

A failed check exits nonzero and writes an `ALERT` to the system journal. An existing ChatGPT automation performs hourly external availability checks, but the journal alone is **not** an external paging service. A separate alert delivery channel is required for immediate infrastructure warnings.

The script does not read, modify, log, or transmit patient records. Do not deploy to a different server without adjusting the target service and checking backup paths. Retain a previous production release for rollback.
