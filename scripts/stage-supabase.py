"""Copy FocusGrove into private staging tables. No client access or production switch."""
import json
import pathlib
import subprocess
import tempfile
import requests
from collections import Counter

project = "focusgrove-aditox"
target = "cuhqgapxqezhqkwpyziv"
config = pathlib.Path.home() / ".config/configstore/firebase-tools.json"
token = json.loads(config.read_text())["tokens"]["access_token"]
headers = {"Authorization": "Bearer " + token}
base = f"https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents"

def pages(url, key, **params):
    while True:
        response = requests.get(url, headers=headers, params=params, timeout=30)
        response.raise_for_status()
        data = response.json()
        yield from data.get(key, [])
        if not data.get("nextPageToken"):
            break
        params["pageToken"] = data["nextPageToken"]

records = {}
def collect(path, children=()):
    for doc in pages(base+"/"+path, "documents", pageSize=100, showMissing="true"):
        name = doc["name"].split("/documents/",1)[1]
        if "createTime" in doc:
            records[name] = doc.get("fields", {})
        for child in children:
            collect(name+"/"+child)

for account in pages(f"https://identitytoolkit.googleapis.com/v1/projects/{project}/accounts:batchGet","users",maxResults=500):
    records["accounts/"+account["localId"]] = {k:account[k] for k in ["email","emailVerified","displayName","disabled","createdAt"] if k in account}
collect("users",["sessions","rooms"])
collect("groups",["members","messages"])
collect("chatCooldown")
counts = Counter(k.split("/")[-2] for k in records)
print(counts)
if not counts["accounts"] or not counts["users"]:
    raise RuntimeError("Empty source")
with tempfile.TemporaryDirectory() as tmp:
    file = pathlib.Path(tmp)/"stage.sql"
    with file.open("w") as out:
        out.write("""begin;
create schema if not exists fg_import;
revoke all on schema fg_import from public, anon, authenticated;
create table if not exists fg_import.documents(path text primary key, payload jsonb not null);
alter table fg_import.documents enable row level security;
revoke all on fg_import.documents from public, anon, authenticated;
set local standard_conforming_strings = on;
""")
        for path,value in records.items():
            def quote(v):
                return "'" + v.replace("'","''") + "'"
            out.write("insert into fg_import.documents values ("+quote(path)+","+quote(json.dumps(value))+") on conflict(path) do update set payload=excluded.payload;\n")
        out.write("commit;")
    result=subprocess.run(["npx","--yes","supabase","db","query","--remote="+target,"--yes","--file",str(file)],capture_output=True)
    if result.returncode:
        print("Staging failed",result.stderr[:200])
        raise SystemExit(1)
