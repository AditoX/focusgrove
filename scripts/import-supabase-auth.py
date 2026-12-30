"""Import Firebase identities with an immutable data-owner mapping. Safe to rerun."""
import json
import subprocess
import uuid
import requests

PROJECT = "cuhqgapxqezhqkwpyziv"
URL = f"https://{PROJECT}.supabase.co/auth/v1/admin/users"

def cli(*args):
    return json.loads(subprocess.check_output(
        ["npx", "--yes", "supabase", *args, "--remote=" + PROJECT, "-o", "json"],
        stderr=subprocess.DEVNULL))

def main():
    accounts = cli("db", "query", "--yes",
                   "select path, payload from fg_import.documents where path like 'accounts/%'")["rows"]
    keys = cli("projects", "api-keys")
    secret = next(k["api_key"] for k in keys if k["name"] == "service_role")
    headers = {"apikey": secret, "Authorization": "Bearer " + secret}
    for account in accounts:
        uid = account["path"].split("/")[1]
        p = account["payload"]
        dest = str(uuid.uuid5(uuid.NAMESPACE_URL, "https://focusgrove-aditox.firebaseapp.com/users/" + uid))
        current = requests.get(f"{URL}/{dest}", headers=headers, timeout=20)
        if current.ok:
            if current.json()["app_metadata"].get("firebase_uid") != uid:
                raise RuntimeError("Account mapping conflict")
            continue
        current_status = current.status_code
        if current_status != 404:
            raise RuntimeError(f"Account lookup failed ({current_status})")
        data = {"id": dest, "email": p["email"], "email_confirm": p.get("emailVerified", False),
                "app_metadata": {"firebase_uid": uid},
                "user_metadata": {"display_name": p.get("displayName", "")}}
        if p.get("disabled"):
            data["ban_duration"] = "876000h"
        result = requests.post(URL, json=data, headers=headers, timeout=20)
        if not result.ok or result.json().get("id") != dest:
            raise RuntimeError(f"Auth import failed ({result.status_code}, {result.json().get('error_code')})")
        cli("db", "query", "--yes",
            "insert into fg_import.pending_passwords select id, coalesce(encrypted_password,'') "
            f"from auth.users where id='{dest}' on conflict do nothing")
    print(f"Verified or created {len(accounts)} mapped accounts")

if __name__ == "__main__":
    main()
