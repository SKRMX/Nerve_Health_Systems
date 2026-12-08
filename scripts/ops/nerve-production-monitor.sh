#!/usr/bin/env bash
# NERVE production health: read-only, no tokens, no patient data.
set -euo pipefail
export LC_ALL=C
alerts=()
function alert() { alerts+=("$1"); }
function curl_health() {
  local target="$1" label="$2" data
  if ! data="$(curl --fail --silent --show-error --max-time 10 "$target" 2>/dev/null)";then
    alert "$label health endpoint unavailable"; return
  fi
  if ! printf '%s' "$data" | python3 -c 'import json,sys; d=json.load(sys.stdin); sys.exit(0 if d.get("status")=="ok" else 1)';then
    alert "$label health endpoint did not return status ok"
  fi
}
curl_health 'http://127.0.0.1:3010/api/nerve/health' 'localhost'
curl_health 'https://app.nervehealthsystems.com/api/nerve/health' 'public'
if ! curl --fail --silent --show-error --max-time 12 'https://nervehealthsystems.com/' 2>/dev/null |
     python3 -c 'import sys; s=sys.stdin.read(); sys.exit(0 if "Gratis para siempre" in s and "app.nervehealthsystems.com/autonomous-login" in s else 1)'; then
  alert 'public marketing page failed health/content check'
fi
if ! systemctl is-active --quiet nginx;then alert 'nginx service is inactive';fi
if ! systemctl is-active --quiet nerve-autonomous-backup.timer;then alert 'backup timer is inactive';fi
if ! command -v pg_isready >/dev/null || ! pg_isready -q -h /var/run/postgresql;then alert 'PostgreSQL is not accepting connections';fi
if ! pm2 jlist | node -e '
let s="";process.stdin.on("data",x=>s+=x).on("end",()=>{
 try {const p=JSON.parse(s);const required=["nerve-autonomous-release","nerve-marketing-freemium"];
 process.exit(required.every(n=>p.find(x=>x.name===n)?.pm2_env?.status==="online")?0:1)}catch{process.exit(1)}
})';then alert 'NERVE clinical or marketing PM2 process is offline';fi
disk_used="$(df -P / | awk 'NR==2{gsub(/%/,"",$5);print $5}')"
if [[ ! "$disk_used" =~ ^[0-9]+$ ]] || (( disk_used >= 85 ));then alert "disk usage at or above 85 percent: $disk_used";fi
available_kib="$(awk '/^MemAvailable:/{print $2}' /proc/meminfo)"
if [[ ! "$available_kib" =~ ^[0-9]+$ ]] || (( available_kib < 524288 ));then alert 'available RAM below 512 MiB';fi
latest_backup="$(find /root/nerve-backups/daily -maxdepth 1 -type f -name 'nerve_autonomous_*.dump' -printf '%T@ %p\n' | sort -rn | head -1 | cut -d' ' -f2-)"
if [[ -z "$latest_backup" || ! -s "$latest_backup" ]];then
 alert 'no valid local PostgreSQL dump'
else
 age_seconds="$(( $(date +%s) - $(stat -c %Y "$latest_backup") ))"
 if (( age_seconds > 129600 ));then alert "latest PostgreSQL dump older than 36 hours";fi
fi
if (( ${#alerts[@]} > 0 ));then
 for item in "${alerts[@]}";do logger -t nerve-production-monitor "ALERT $item"; echo "ALERT $item" >&2;done
 exit 1
fi
logger -t nerve-production-monitor 'PASS clinical and marketing pages, nginx, database, PM2, backups and resources'
echo "PASS NERVE production health and infrastructure checks"
