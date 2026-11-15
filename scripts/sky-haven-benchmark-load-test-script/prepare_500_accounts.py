#!/usr/bin/env python3
"""Sync 500 existing accounts from EC2 database and prepare accounts.local.json."""
import concurrent.futures
import http.cookiejar
import json
from pathlib import Path
import sys
import time
import urllib.parse
import urllib.request

HERE = Path(__file__).resolve().parent

def get_admin_session(base_url, email, password):
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    
    req = urllib.request.Request(f'{base_url}/api/auth/csrf')
    with opener.open(req) as resp:
        csrf = json.loads(resp.read().decode()).get('csrfToken')
        
    data = urllib.parse.urlencode({
        'csrfToken': csrf, 'email': email, 'password': password,
        'json': 'true', 'callbackUrl': base_url
    }).encode()
    req = urllib.request.Request(f'{base_url}/api/auth/callback/credentials', data=data, method='POST')
    with opener.open(req) as resp:
        pass
    return opener

def main():
    cfg_file = HERE / 'config.local.json' if (HERE / 'config.local.json').exists() else HERE / 'config.json'
    config = json.loads(cfg_file.read_text(encoding='utf-8-sig'))
    base_url = config['baseUrl'].rstrip('/')
    
    print(f"Connecting to EC2 at {base_url}...")
    opener = get_admin_session(base_url, 'admin@skyhaven.com', 'admin123')
    print("Admin login successful!")
    
    # 1. Fetch existing accounts from server
    print("Fetching residents, staff, and admins from EC2 database...")
    with opener.open(urllib.request.Request(f'{base_url}/api/resources/residents?take=5000')) as resp:
        residents = json.loads(resp.read().decode())
    with opener.open(urllib.request.Request(f'{base_url}/api/resources/staff?take=5000')) as resp:
        staff_list = json.loads(resp.read().decode())
    with opener.open(urllib.request.Request(f'{base_url}/api/resources/users?take=5000')) as resp:
        users = json.loads(resp.read().decode())
        
    print(f"Found {len(residents)} residents, {len(staff_list)} staff, {len(users)} users on server.")
    
    # Target counts for 500 users (80% resident, 16% staff, 4% admin)
    target_residents = 400
    target_staff = 80
    target_admins = 20
    
    # Filter valid
    selected_residents = [r for r in residents if r.get('phone') and r.get('unit') and r.get('unit') != '-'][:target_residents]
    selected_staff = [s for s in staff_list if s.get('code') and s.get('status') == 'Active'][:target_staff]
    selected_admins = [u for u in users if u.get('email') and u.get('status') == 'Active'][:target_admins]
    
    if len(selected_residents) < target_residents or len(selected_staff) < target_staff or len(selected_admins) < target_admins:
        print(f"Not enough accounts: residents={len(selected_residents)}/{target_residents}, staff={len(selected_staff)}/{target_staff}, admins={len(selected_admins)}/{target_admins}")
        sys.exit(1)
        
    print(f"Selected {len(selected_residents)} residents, {len(selected_staff)} staff, {len(selected_admins)} admins for 500 VU.")
    print("Updating passwords across EC2 database...")
    
    t0 = time.time()
    def update_resident_pw(r):
        req = urllib.request.Request(
            f"{base_url}/api/resources/residents/{r['id']}",
            data=json.dumps({'appPassword': 'resident123'}).encode(),
            headers={'Content-Type': 'application/json'},
            method='PATCH'
        )
        with opener.open(req) as resp:
            pass
        return {'role': 'resident', 'phone': r['phone'], 'password': 'resident123', 'id': r['id']}

    def update_staff_pw(s):
        req = urllib.request.Request(
            f"{base_url}/api/resources/staff/{s['id']}",
            data=json.dumps({'mobilePassword': 'staff123'}).encode(),
            headers={'Content-Type': 'application/json'},
            method='PATCH'
        )
        with opener.open(req) as resp:
            pass
        return {'role': 'staff', 'code': s['code'], 'password': 'staff123', 'id': s['id']}

    def update_admin_pw(u):
        if u['email'] == 'admin@skyhaven.com':
            return {'role': 'admin', 'email': u['email'], 'password': 'admin123', 'id': u['id']}
        req = urllib.request.Request(
            f"{base_url}/api/resources/users/{u['id']}",
            data=json.dumps({'password': 'admin123'}).encode(),
            headers={'Content-Type': 'application/json'},
            method='PATCH'
        )
        with opener.open(req) as resp:
            pass
        return {'role': 'admin', 'email': u['email'], 'password': 'admin123', 'id': u['id']}

    accounts = []
    # Use 20 concurrent threads for fast batch update
    with concurrent.futures.ThreadPoolExecutor(max_workers=20) as executor:
        f_res = [executor.submit(update_resident_pw, r) for r in selected_residents]
        f_stf = [executor.submit(update_staff_pw, s) for s in selected_staff]
        f_adm = [executor.submit(update_admin_pw, u) for u in selected_admins]
        
        for f in concurrent.futures.as_completed(f_res + f_stf + f_adm):
            accounts.append(f.result())
            if len(accounts) % 50 == 0:
                print(f"  Updated {len(accounts)}/500 accounts...")
                
    print(f"Finished setting passwords in {time.time() - t0:.1f} seconds!")
    
    # Save to accounts.local.json
    out_file = HERE / 'accounts.local.json'
    out_file.write_text(json.dumps(accounts, indent=2), encoding='utf-8')
    print(f"SAVED {len(accounts)} accounts to: {out_file}")
    
    # Also update roleWeights in config.json to 80:16:4
    config['roleWeights'] = {'resident': 80, 'staff': 16, 'admin': 4}
    cfg_file.write_text(json.dumps(config, indent=2), encoding='utf-8')
    if (HERE / 'config.json').exists():
        (HERE / 'config.json').write_text(json.dumps(config, indent=2), encoding='utf-8')
    print("Config roleWeights updated to resident: 80, staff: 16, admin: 4.")
    print("\nSUCCESS! You can now run:")
    print("  python run.py --users 500 --ramp 60 --hold 300")

if __name__ == '__main__':
    main()
