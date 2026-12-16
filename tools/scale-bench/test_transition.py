"""Every way the move into better_organizing.db can go, on throwaway folders (nothing touches Stash):

    python3 test_transition.py /tmp/transition-test

A. a small library moves by itself, on first use        E. writing the JSON back, going back to 1.12 and
B. a big one moves in the background, with progress        coming back: what 1.12 scanned meanwhile comes in
C. not enough disk space: a clear message, no change    F. the export alone doesn't make it move again
D. a move that fails: recorded, nothing lost, retried   G. two requests at once on first use: one move
H. the checks (setup page / "Data: check the database") say the right things"""
import base64, json, os, random, shutil, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.normpath(os.path.join(HERE, "..", "..", "plugins", "BetterTaggingAI"))
ROOT = sys.argv[1]
results = []


def check(name, ok, detail=""):
    results.append((name, ok))
    print(("  ok    " if ok else "  FAIL  ") + name + (f"  ({detail})" if detail else ""), flush=True)


def fresh(name, n=200, seed=1):
    """A plugin folder with the add-on's two scripts and JSON records for n made-up items."""
    d = os.path.join(ROOT, name, "BetterTaggingAI")
    os.makedirs(d, exist_ok=True)
    for f in os.listdir(d):
        p = os.path.join(d, f)
        if os.path.isfile(p):
            os.remove(p)
    for f in ("btt_core.py", "better_tagging_ai.py"):
        shutil.copy(os.path.join(SRC, f), d)
    rnd = random.Random(seed)
    looks = {f"image:{i}": {"p": f"/m/{i}.jpg", "e": base64.b64encode(rnd.randbytes(512)).decode()} for i in range(1, n + 1)}
    faces = {f"image:{i}": {"p": f"/m/{i}.jpg", "f": [[base64.b64encode(rnd.randbytes(128)).decode()]], "d": 2} for i in range(1, n + 1)}
    json.dump(looks, open(os.path.join(d, "look_items.json"), "w"))
    json.dump(faces, open(os.path.join(d, "face_items.json"), "w"))
    return d, looks, faces


def core(d):
    """The add-on's code from that folder, in a fresh process-like state."""
    import importlib.util
    spec = importlib.util.spec_from_file_location(f"core_{abs(hash(d))}_{time.time_ns()}", os.path.join(d, "btt_core.py"))
    c = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(c)
    c.logs = []
    c.log = lambda lvl, msg, *a: c.logs.append((lvl, msg))
    c.progress = lambda p: None
    return c


def entries(c, d, table):
    return dict(c.StoreMap(d, table).items())


print("A. small library")
d, looks, faces = fresh("a")
c = core(d)
c.store_db(d)
check("moved on first use", entries(c, d, "looks") == looks and entries(c, d, "faces") == faces)
check("old files kept as .before-db", os.path.exists(d + "/look_items.json.before-db") and not os.path.exists(d + "/look_items.json"))
check("said so in the log", any("moved into better_organizing.db" in m for _, m in c.logs))

print("B. big library: in the background")
d, looks, faces = fresh("b", n=30000)
c = core(d)
c.STORE_MOVE_INLINE = 1000  # (as if it were big)
seen = []
try:
    c.store_db(d)
    check("started in the background", False, "it moved inline")
except c.StoreMoving as e:
    seen.append(str(e))
    check("started in the background", True, str(e)[:90])
t = time.time()
while time.time() - t < 120:
    c = core(d); c.STORE_MOVE_INLINE = 1000
    try:
        c.store_db(d)
        break
    except c.StoreMoving as e:
        seen.append(str(e)); time.sleep(0.3)
check("finished, then opens", entries(c, d, "looks") == looks and entries(c, d, "faces") == faces, f"{time.time() - t:.1f} s")
check("pages said it was moving meanwhile", all("Moving your scan records" in s for s in seen), f"{len(seen)} message(s)")
job = json.load(open(d + "/store_move.json"))
check("job recorded as done", bool(job.get("done")) and not job.get("error"))

print("C. not enough disk space")
d, looks, faces = fresh("c")
c = core(d)
real = c.shutil.disk_usage
c.shutil.disk_usage = lambda p: real(p)._replace(free=1000)
try:
    c.store_db(d); check("refused with a message", False)
except c.NotReady as e:
    check("refused with a message", "Not enough disk space" in str(e), str(e)[:100])
check("nothing changed", os.path.exists(d + "/look_items.json") and not os.path.exists(d + "/better_organizing.db"))
c.shutil.disk_usage = real

print("D. a move that fails")
d, looks, faces = fresh("d", n=3000)
txt = open(d + "/look_items.json").read()
open(d + "/look_items.json", "w").write(txt[: len(txt) // 2])  # cut off half way
c = core(d); c.STORE_MOVE_INLINE = 1000
try:
    c.store_db(d)
except c.StoreMoving:
    pass
t = time.time()
while time.time() - t < 60 and not json.load(open(d + "/store_move.json")).get("error"):
    time.sleep(0.3)
job = json.load(open(d + "/store_move.json"))
check("the failure is recorded", bool(job.get("error")), (job.get("error") or "")[:80])
check("the files are untouched", open(d + "/look_items.json").read() == txt[: len(txt) // 2] and os.path.exists(d + "/face_items.json"))
c = core(d)
chk = c.store_checks(d)
check("the check says what happened and what to do", any(x["status"] == "fail" and "stopped" in x["detail"] and "Nothing was lost" in x["fix"] for x in chk))
c = core(d); c.STORE_MOVE_INLINE = 1000
try:
    c.store_db(d); check("doesn't loop retrying on its own", False)
except c.StoreMoving as e:
    check("doesn't loop retrying on its own", False, "started the move again on the same broken file")
except c.NotReady as e:
    check("doesn't loop retrying on its own", "stopped" in str(e) and "Nothing was lost" in str(e), str(e)[:110])
open(d + "/look_items.json", "w").write(txt)  # fixed
c = core(d)
c.run_store_move(d)
check("the task moves it once fixed", entries(c, d, "looks") == looks and entries(c, d, "faces") == faces)
check("the check is happy again", all(x["status"] == "ok" for x in core(d).store_checks(d, thorough=True)))

print("E. writing the JSON back, going back to 1.12, and coming back")
d, looks, faces = fresh("e")
c = core(d); c.store_db(d)
c.store_save(d, "looks", {"image:9001": {"p": "/m/9001.jpg", "e": looks["image:1"]["e"]}})
c.store_export_json(d)
back = json.load(open(d + "/look_items.json"))
check("the JSON files are complete", back == dict(looks, **{"image:9001": {"p": "/m/9001.jpg", "e": looks["image:1"]["e"]}}) and
      json.load(open(d + "/face_items.json")) == faces)
# 1.12 scans something new and saves its file
back["image:9002"] = {"p": "/m/9002.jpg", "e": looks["image:2"]["e"]}
time.sleep(0.01)
json.dump(back, open(d + "/look_items.json", "w"))
c = core(d); c.store_db(d)
got = entries(c, d, "looks")
check("updating again brings in what 1.12 scanned", "image:9002" in got and got == back)
check("and the export note is cleared", not os.path.exists(d + "/store_exported.json"))

print("F. the export alone doesn't move anything again")
d, looks, faces = fresh("f")
c = core(d); c.store_db(d); c.store_export_json(d)
v0 = c.store_version(d, "looks")
c = core(d); c.store_db(d)
check("nothing brought in", c.store_version(d, "looks") == v0 and os.path.exists(d + "/look_items.json"))

print("G. two requests at once on first use")
d, looks, faces = fresh("g", n=20000)
code = f"import sys,importlib.util; s=importlib.util.spec_from_file_location('m', {d + '/btt_core.py'!r}); c=importlib.util.module_from_spec(s); s.loader.exec_module(c); c.log=lambda *a: None; c.store_db({d!r}); print(c.store_count({d!r}, 'looks'))"
ps = [subprocess.Popen([sys.executable, "-c", code], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True) for _ in range(4)]
outs = [p.communicate(timeout=120) for p in ps]
check("all of them open it", all(o.strip() == "20000" for o, _ in outs), str([o.strip() or e[-80:] for o, e in outs]))
c = core(d)
check("moved once, nothing doubled", c.store_version(d, "looks") == 1 and entries(c, d, "looks") == looks,
      f"version {c.store_version(d, 'looks')}")

print("H. the checks")
names = {x["title"]: x["status"] for x in c.store_checks(d, thorough=True)}
check("healthy database: all ok", set(names.values()) == {"ok"}, str(names))

bad = [n for n, ok in results if not ok]
print(f"\n{len(results) - len(bad)} of {len(results)} passed" + (f" - failed: {bad}" if bad else ""))
sys.exit(1 if bad else 0)
