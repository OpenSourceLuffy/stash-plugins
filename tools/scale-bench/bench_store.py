"""Scale benchmark for Better Organizing's item records: a made-up library of N items (picture and face
fingerprints like the real ones), timed the old way (look_items.json / face_items.json read and written whole)
and the new way (better_organizing.db). Nothing here talks to Stash.

    python3 bench_store.py 100000 /tmp/bench          # one size
    python3 bench_store.py 15000,100000,1000000 /tmp/bench

Each run is its own process, so peak memory (maxrss) is the run's alone. The folder is made fresh per size and can
be deleted afterwards (about 1.5 GB per million items, both ways together)."""
import base64, json, os, random, resource, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
CORE = os.path.join(HERE, "..", "..", "plugins", "BetterTaggingAI")


def fake_items(n, seed=1):
    """(key, look entry, face entry) for a made-up library, shaped like the real files (12% scenes with a few frames),
    one at a time (a million don't need to fit in memory)."""
    rnd = random.Random(seed)
    for i in range(1, n + 1):
        kind = "scene" if rnd.random() < 0.12 else "image"
        key, path = f"{kind}:{i}", f"/media/library/{i // 1000:04d}/{i}.{'mp4' if kind == 'scene' else 'jpg'}"
        look = {"p": path, "e": base64.b64encode(rnd.randbytes(512)).decode()}
        nf = (rnd.choice([0, 0, 1, 1, 2]) if kind == "image" else 5)
        groups = [[base64.b64encode(rnd.randbytes(128)).decode() for _ in range(rnd.choice([0, 1, 1, 2]))] for _ in range(max(1, nf))]
        face = {"p": path, "f": groups, **({"n": len(groups), "t": [10 * g for g in range(len(groups))]} if kind == "scene" else {}), "d": 2}
        yield key, look, face


def write_files(n, dirs):
    """look_items.json and face_items.json in each folder, written as they're made."""
    outs = [(open(os.path.join(d, "look_items.json"), "w"), open(os.path.join(d, "face_items.json"), "w")) for d in dirs]
    for lf, ff in outs:
        lf.write("{"); ff.write("{")
    for at, (key, look, face) in enumerate(fake_items(n)):
        sep = "," if at else ""
        lk, fc = f"{sep}{json.dumps(key)}:{json.dumps(look)}", f"{sep}{json.dumps(key)}:{json.dumps(face)}"
        for lf, ff in outs:
            lf.write(lk); ff.write(fc)
    for lf, ff in outs:
        lf.write("}"); ff.write("}"); lf.close(); ff.close()


def peak_mb():
    r = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    return r / 1e6 if sys.platform == "darwin" else r / 1e3


def step(name, fn):
    t = time.time()
    out = fn()
    print(f"  {name:34s} {time.time() - t:8.2f} s   peak {peak_mb():7.0f} MB", flush=True)
    return out


def run(way, n, folder):
    sys.path.insert(0, CORE)
    import btt_core as c  # noqa: PLC0415
    c.log = lambda *a: None
    keys = [f"{'image'}:{i}" for i in random.Random(2).sample(range(1, n + 1), min(1000, n))]
    new = {f"image:{n + 1 + j}": {"p": f"/new/{j}.jpg", "e": base64.b64encode(os.urandom(512)).decode()} for j in range(50)}
    print(f"{way} - {n:,} items")
    if way == "json":
        path = os.path.join(folder, "look_items.json")
        data = step("open (read the whole file)", lambda: json.load(open(path)))
        step("look up 1,000 items", lambda: [data.get(k) for k in keys])
        step("go through every item", lambda: sum(1 for _, v in data.items() if v.get("e")))
        def save():  # (what LookCache.save did: read it again under the lock, add, write it all)
            with c.locked_json(path) as d:
                d.update(new)
        step("save 50 new fingerprints", save)
        step("count scenes (progress line)", lambda: sum(1 for k in json.load(open(path)) if k.startswith("scene:")))
    else:
        step("open", lambda: c.store_db(folder))
        m = c.StoreMap(folder, "looks")
        step("look up 1,000 items", lambda: [m.get(k) for k in keys])
        step("go through every item", lambda: sum(1 for _, v in m.items() if v.get("e")))
        step("save 50 new fingerprints", lambda: c.store_save(folder, "looks", new))
        step("count scenes (progress line)", lambda: c.store_count(folder, "looks", "scene:"))
    print(f"  {'file size':34s} {sum(os.path.getsize(os.path.join(folder, f)) for f in os.listdir(folder) if f.endswith(('.json', '.db'))) / 1e6:8.0f} MB", flush=True)


def main():
    if len(sys.argv) > 3:  # (a child: one way, one size)
        return run(sys.argv[3], int(sys.argv[1]), sys.argv[2])
    for n in [int(x) for x in sys.argv[1].split(",")]:
        base = os.path.join(sys.argv[2], f"n{n}")
        jdir, ddir = os.path.join(base, "json"), os.path.join(base, "db")
        os.makedirs(jdir, exist_ok=True)
        os.makedirs(ddir, exist_ok=True)
        if not os.path.exists(os.path.join(ddir, "better_organizing.db")):
            t = time.time()
            write_files(n, (jdir, ddir) if "json" in os.environ.get("BENCH_WAYS", "json,db") else (ddir,))
            print(f"made {n:,} items in {time.time() - t:.0f} s")
            # (the database side moves its JSON in on first open: timed here, once)
            t = time.time()
            subprocess.run([sys.executable, "-c", f"import sys; sys.path.insert(0, {CORE!r}); import btt_core as c; c.log=lambda *a: None; c.store_db({ddir!r}); import resource, sys as s0; r = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss; print(f'  (peak memory while moving: {{r / 1e6 if s0.platform == \"darwin\" else r / 1e3:.0f}} MB)')"], check=True)
            print(f"moved into the database in {time.time() - t:.0f} s")
        ways = os.environ.get("BENCH_WAYS", "json,db").split(",")  # (BENCH_WAYS=db: skip the old way, e.g. at a size
        for way, d in (("json", jdir), ("db", ddir)):            #  whose JSON wouldn't fit in memory)
            if way not in ways:
                continue
            subprocess.run([sys.executable, __file__, str(n), d, way], check=True)


if __name__ == "__main__":
    main()
