import csv
import secrets
import string
import urllib3
import requests

# Disable SSL warnings for self-signed Proxmox certificates
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

# --- CONFIGURATION ---
PROXMOX_HOST = "https://mac-studio.tail3a29b9.ts.net:10000"
API_TOKEN = "root@pam!create=02aac9b1-d65f-450e-a54e-3010074c8c33"
REALM = "pve"
GROUP_NAME = "Student"
ROLE_NAME = "Student"  
CSV_FILENAME = "credentials.csv"
START_NUM = 1
END_NUM = 40  # Produces student01 through student40 (40 users/pools)
# ---------------------

HEADERS = {
    "Authorization": f"PVEAPIToken={API_TOKEN}"
}

def generate_password(length=8):
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))

def api_request(method, endpoint, data=None):
    url = f"{PROXMOX_HOST}/api2/json{endpoint}"
    response = requests.request(method, url, headers=HEADERS, data=data, verify=False)
    if not response.ok:
        raise RuntimeError(f"{method} {endpoint} failed ({response.status_code}): {response.text}")
    return response.json()

def main():
    # 1. Create the 'Student' group (ignore error if it already exists)
    try:
        api_request("POST", "/access/groups", data={"groupid": GROUP_NAME, "comment": "Workshop Students"})
        print(f"Created group: {GROUP_NAME}")
    except RuntimeError as e:
        if "already exists" in str(e):
            print(f"Group '{GROUP_NAME}' already exists, continuing...")
        else:
            raise

    credentials = []

    # 2. Create users, pools, and assign pool permissions
    for i in range(START_NUM, END_NUM + 1):
        username = f"student{i:02d}"
        userid = f"{username}@{REALM}"
        poolid = f"student{i:02d}"
        password = generate_password(8)

        # Create user and assign to 'Student' group
        api_request("POST", "/access/users", data={
            "userid": userid,
            "password": password,
            "groups": GROUP_NAME,
            "enable": 1
        })

        # Create dedicated pool
        api_request("POST", "/pools", data={
            "poolid": poolid,
            "comment": f"Pool for {username}"
        })

        # Assign user to their pool via ACL
        api_request("PUT", "/access/acl", data={
            "path": f"/pool/{poolid}",
            "users": userid,
            "roles": ROLE_NAME
        })

        credentials.append([username, userid, password, GROUP_NAME, poolid, ROLE_NAME])
        print(f"Provisioned {userid} -> pool '{poolid}'")

    # 3. Export credentials to CSV
    with open(CSV_FILENAME, mode="w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["Username", "UserID", "Password", "Group", "Pool", "PoolRole"])
        writer.writerows(credentials)

    print(f"\nDone. Exported {len(credentials)} accounts to {CSV_FILENAME}.")

if __name__ == "__main__":
    main()