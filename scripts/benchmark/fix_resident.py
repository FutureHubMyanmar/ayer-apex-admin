#!/usr/bin/env python3
"""Automatically link test resident account to an available unit in the database."""
import http.cookiejar
import json
from pathlib import Path
import sys
import urllib.parse
import urllib.request

HERE = Path(__file__).resolve().parent

def main():
    cfg_file = HERE / 'config.local.json' if (HERE / 'config.local.json').exists() else HERE / 'config.json'
    acc_file = HERE / 'accounts.local.json' if (HERE / 'accounts.local.json').exists() else HERE / 'accounts.json'
    
    if not cfg_file.exists():
        print(f"Config file not found: {cfg_file}")
        sys.exit(1)
    if not acc_file.exists():
        print(f"Accounts file not found: {acc_file}")
        sys.exit(1)
        
    config = json.loads(cfg_file.read_text(encoding='utf-8-sig'))
    accounts = json.loads(acc_file.read_text(encoding='utf-8-sig'))
    
    base_url = config['baseUrl'].rstrip('/')
    admin_acc = next((a for a in accounts if a.get('role') == 'admin'), None)
    resident_acc = next((a for a in accounts if a.get('role') == 'resident'), None)
    
    if not admin_acc:
        print("No admin account found in accounts file")
        sys.exit(1)
    if not resident_acc:
        print("No resident account found in accounts file")
        sys.exit(1)
        
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    
    print(f"Target Server: {base_url}")
    print(f"Logging in as admin: {admin_acc['email']}...")
    
    # 1. Get CSRF token
    csrf_req = urllib.request.Request(f"{base_url}/api/auth/csrf")
    with opener.open(csrf_req) as resp:
        csrf_data = json.loads(resp.read().decode('utf-8'))
        csrf_token = csrf_data.get('csrfToken')
        
    if not csrf_token:
        print("Failed to get CSRF token")
        sys.exit(1)
        
    # 2. Login
    login_data = urllib.parse.urlencode({
        'csrfToken': csrf_token,
        'email': admin_acc['email'],
        'password': admin_acc['password'],
        'json': 'true',
        'callbackUrl': base_url
    }).encode('utf-8')
    login_req = urllib.request.Request(f"{base_url}/api/auth/callback/credentials", data=login_data, method='POST')
    with opener.open(login_req) as resp:
        login_res = json.loads(resp.read().decode('utf-8'))
        print("Admin login successful!")
        
    # 3. List residents
    res_req = urllib.request.Request(f"{base_url}/api/resources/residents")
    with opener.open(res_req) as resp:
        residents = json.loads(resp.read().decode('utf-8'))
        
    target_phone = str(resident_acc.get('phone', '')).replace(' ', '').replace('-', '')
    norm_target = target_phone[-9:] if len(target_phone) >= 9 else target_phone
    
    matched = None
    for r in residents:
        r_phone = str(r.get('phone') or r.get('_raw', {}).get('phone') or '').replace(' ', '').replace('-', '')
        if norm_target in r_phone or r.get('id') == resident_acc.get('id'):
            matched = r
            break
            
    if not matched:
        print(f"Could not find resident with phone '{resident_acc.get('phone')}' in {len(residents)} residents on server.")
        print("Existing residents:")
        for r in residents[:5]:
            print(f"  - {r.get('name')} (Code: {r.get('code')}, Phone: {r.get('phone')}, Unit: {r.get('unit')})")
        sys.exit(1)
        
    resident_id = matched['id']
    current_unit = matched.get('unit')
    raw_data = matched.get('_raw', {})
    current_unit_id = raw_data.get('unitId')
    
    print(f"Found Resident: {matched.get('name')} (ID: {resident_id}, Phone: {matched.get('phone')}, Unit: {current_unit})")
    
    if current_unit_id and current_unit and current_unit != '-':
        print(f"Resident is already linked to Unit: {current_unit} (ID: {current_unit_id})")
        return
        
    # 4. Fetch available units
    units_req = urllib.request.Request(f"{base_url}/api/resources/units")
    with opener.open(units_req) as resp:
        units = json.loads(resp.read().decode('utf-8'))
        
    if not units:
        print("No units found on server to link! Please create at least one unit first in the admin dashboard.")
        sys.exit(1)
        
    selected_unit = units[0]
    unit_id = selected_unit['id']
    unit_num = selected_unit.get('unitNumber') or selected_unit.get('_raw', {}).get('unitNumber') or selected_unit.get('code')
    print(f"Linking resident to Unit: {unit_num} (ID: {unit_id})...")
    
    # 5. Patch resident
    patch_data = json.dumps({'unitId': unit_id}).encode('utf-8')
    patch_req = urllib.request.Request(
        f"{base_url}/api/resources/residents/{resident_id}",
        data=patch_data,
        headers={'Content-Type': 'application/json'},
        method='PATCH'
    )
    with opener.open(patch_req) as resp:
        updated = json.loads(resp.read().decode('utf-8'))
        print(f"SUCCESS! Resident {matched.get('name')} is now linked to Unit {unit_num}!")
        print("You can now run the benchmark test again:")
        print("  python run.py --users 3 --ramp 10 --hold 30")

if __name__ == '__main__':
    main()
