"""Step 1: synthesise the voice-over (edge-tts), measure it, and write
storyboard.json + timeline.json (the contract for the visuals and the mixer).

Run:  uv run --no-project python -I pitch/video/tools/build_timeline.py
Needs: uvx (edge-tts) and ffmpeg/ffprobe from winget.
"""
import json
import math
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.dirname(HERE)
VO_DIR = os.path.join(VIDEO, "audio", "vo")
WORK = os.environ.get("KAAN_WORK", os.path.join(VIDEO, "audio", "_work"))
os.makedirs(VO_DIR, exist_ok=True)
os.makedirs(WORK, exist_ok=True)

FFBIN = os.path.join(os.environ["LOCALAPPDATA"], "Microsoft", "WinGet", "Links")
FFMPEG = os.path.join(FFBIN, "ffmpeg.exe")
FFPROBE = os.path.join(FFBIN, "ffprobe.exe")

VOICE = "en-IN-NeerjaNeural"
HI_VOICE = "hi-IN-SwaraNeural"
RATE = "+10%"
LEAD = 0.3   # narration starts this long after a card begins
TAIL = 0.8   # breathing room after the narration ends (lead + tail = 1.1 s)

# ---------------------------------------------------------------- scene data
# Card scenes: narration is one block; "items" reveal on a sentence of that narration.
# App scenes: fixed length, narration lines at fixed offsets, events listed for the recorder.
SCENES = [
    dict(
        id="s01_hook", type="card", title="Hook",
        text="A pump fails. The shop loses days of work. A sensor to warn you costs ten thousand rupees or more, for each machine.",
        headline="A pump fails. Days lost.", subline="Sensors cost Rs 10,000+ per machine",
        items=[dict(text="Pump stops: days of work lost", sentence=1), dict(text="Sensor: Rs 10,000+ per machine", sentence=3)],
        visual="Dark warm background. A pump icon with a pulsing red dot appears and a clock or calendar ticks forward a few days. Then a price tag Rs 10,000+ stamps onto the pump. Slow push-in.",
        sfx=[dict(sentence=1, type="thud", note="pump stops"), dict(sentence=3, type="tick", note="price tag lands")],
        whoosh_in=False,
    ),
    dict(
        id="s02_insight", type="card", title="Insight",
        text="A good mechanic listens first. And every machine already has a phone beside it.",
        headline="Every machine has a phone", subline="Mechanics listen. Your phone can too.",
        items=[dict(text="Mechanics listen first", sentence=1), dict(text="A phone beside every machine", sentence=2)],
        visual="Sound-wave line draws across the card. An ear icon on the left, then a phone icon appears beside a motor on the right and the wave flows from motor to phone.",
        sfx=[dict(sentence=2, type="tick", note="phone appears")],
        whoosh_in=True,
    ),
    dict(
        id="s03_product", type="card", title="Product in 3 steps",
        text="Kaan turns that phone into a health check. One, record the machine while it is healthy. Two, check it any time, in ten seconds. Three, get a plain answer in your language.",
        headline="Record. Check. Understand.", subline="Three steps. No sensor.",
        items=[dict(text="1  Record it once, while healthy", sentence=2), dict(text="2  Check any time, 10 seconds", sentence=3), dict(text="3  Plain answer: English, Hindi, Odia", sentence=4)],
        visual="Kaan wordmark top-left. Three numbered rows slide in one by one, each with a simple icon (microphone, stopwatch, speech bubble), synced to the narration sentences.",
        sfx=[dict(sentence=2, type="pop", note="step 1"), dict(sentence=3, type="pop", note="step 2"), dict(sentence=4, type="pop", note="step 3")],
        whoosh_in=True,
    ),
    dict(
        id="s04_app_enrol_healthy", type="app", title="App: sample fan, enrol, healthy check",
        duration=15.8,
        lines=[
            dict(key="a", offset=0.6, text="This demo uses a synthetic sample fan."),
            dict(key="b", offset=10.6, text="Checked against its own fingerprint, it is healthy."),
        ],
        headline="Try it: a sample fan", subline="Synthetic sample, no microphone",
        label="Synthetic sample fan (not a real recording)",
        visual="Screen recording of https://kaan-nine.vercel.app/?autodemo=1 in a phone-sized frame. Show Home, tap 'Try with a sample fan (synthetic)', fingerprint saved, then a Healthy check ending on the green Healthy result. Keep a small lower-third label: 'Synthetic sample fan, not a real recording'.",
        events=[
            dict(t=0.0, action="App home visible"),
            dict(t=1.6, action="Tap 'Try with a sample fan (synthetic)'", sfx="click"),
            dict(t=4.5, action="Healthy fingerprint saved", sfx="tick"),
            dict(t=6.8, action="Tap Healthy check; recording progress runs (cut or speed up to fit)", sfx="click"),
            dict(t=10.3, action="Green 'Healthy' verdict appears", sfx="chime_healthy"),
        ],
        whoosh_in=True,
    ),
    dict(
        id="s05_app_wobble_live", type="app", title="App: wobble check, Check now, live view",
        duration=16.2,
        lines=[
            dict(key="a", offset=0.5, text="Now the same fan, with a wobble added."),
            dict(key="b", offset=8.5, text="Check now."),
            dict(key="c", offset=12.0, text="In live view, the bands that changed turn red."),
        ],
        headline="Add a wobble", subline="Check now: likely imbalance",
        label="Synthetic wobble on the sample fan",
        visual="Screen recording continues. Tap the imbalance/wobble check, short progress, then the red 'Check now' verdict with 'Likely imbalance'. Then open Live view: healthy fingerprint and live sound overlaid, the changed bands turn red, score chip rises, wobble note appears.",
        events=[
            dict(t=3.3, action="Tap the wobble (imbalance) check", sfx="click"),
            dict(t=5.4, action="Progress running (riser builds)", sfx=None),
            dict(t=8.0, action="Red 'Check now' verdict, 'Likely imbalance' appears", sfx="alert_check"),
            dict(t=11.0, action="Tap Live view", sfx="click"),
            dict(t=12.4, action="Bands start turning red, one after another (4 blips to 13.3)", sfx="blip"),
            dict(t=13.5, action="Score chip and 'wobble at X Hz' note visible, hold to the end", sfx=None),
        ],
        whoosh_in=False,
    ),
    dict(
        id="s06_app_verdict", type="app", title="App: verdict in the mechanic's language",
        duration=None,  # computed from the content below
        lines=[
            dict(key="a", offset=0.4, text="The answer comes in English, Hindi or Odia."),
            dict(key="v", after="a", gap=0.5, voice=HI_VOICE, text="संभवतः असंतुलन। मशीन बंद करें, पंखुड़ियाँ साफ़ करें, बोल्ट कसें।",
                 note="Spoken verdict (Hindi, see notes: no Odia neural voice exists in edge-tts). Pre-rendered voice-over; do not capture the app speech."),
        ],
        headline="Answer in your language", subline="English, Hindi and Odia",
        label="Verdict read aloud in Hindi; Odia text shown",
        visual="Screen recording. Back on the Check now result, show the explanation card. While the spoken line plays the Hindi explanation is on screen. When it ends, tap the language switch to Odia (ଓଡ଼ିଆ) and hold on the Odia explanation text.",
        events=[
            dict(t=0.0, action="Result card with explanation visible", sfx=None),
            dict(t="LANG_HI", action="Switch to Hindi (language chip), Hindi explanation on screen while the voice speaks", sfx="click"),
            dict(t="LANG_OD", action="Switch to Odia, hold on the Odia explanation until the end", sfx="click"),
        ],
        whoosh_in=False,
    ),
    dict(
        id="s07_how", type="card", title="How it works",
        text="On the phone, an F F T splits the sound into bands. Each machine gets its own noise floor, so a louder room is not a fault. A modulation check catches the wobble. The audio never leaves the phone, and AI only rewords the answer.",
        headline="Audio stays on the phone", subline="On-device analysis, own noise floor",
        items=[dict(text="On-device FFT, 64 bands", sentence=1), dict(text="Per-machine noise floor", sentence=2), dict(text="Modulation check for wobble", sentence=3), dict(text="Audio never leaves the phone. AI only rewords.", sentence=4)],
        visual="Simple pipeline diagram builds left to right: phone mic, FFT bands, noise-floor comparison, verdict. A padlock sits on the phone. A small 'AI: rewords only' tag attaches to the last box. Items light up in sync with the narration.",
        sfx=[dict(sentence=1, type="tick", note="item 1"), dict(sentence=2, type="tick", note="item 2"), dict(sentence=3, type="tick", note="item 3"), dict(sentence=4, type="pop", note="item 4 (padlock)")],
        whoosh_in=True,
    ),
    dict(
        id="s08_honest", type="card", title="Honest engineering",
        text="We kept it honest. Sixty unit tests pass, and Python checks the same maths. On a hard public factory-noise benchmark, Kaan is close to chance, and we say so.",
        headline="Tested. Honest about limits.", subline="60 tests, Python parity",
        items=[dict(text="60 unit tests pass", sentence=2), dict(text="Python reference: parity tests", sentence=2, delay=2.6), dict(text="DCASE 2020 factory noise: near chance, shown openly", sentence=3)],
        visual="Big '60' counter counts up with a green tick, next to a small Python logo-free badge reading 'Python parity'. Then an honest note card: 'DCASE 2020 fan data: close to chance. Reported, not hidden.' Calm, no confetti.",
        sfx=[dict(sentence=2, type="pop", note="60 tests"), dict(sentence=2, delay=2.6, type="tick", note="parity"), dict(sentence=3, type="tick", note="honest note")],
        whoosh_in=True,
    ),
    dict(
        id="s09_pays", type="card", title="Who pays",
        text="Who pays? Pump dealers and motor rewinding shops, who sell upkeep to small workshops. The first machine is free, then forty-nine to ninety-nine rupees a month per machine. Serving costs almost nothing.",
        headline="Dealers pay, per machine", subline="Rs 49-99 per machine per month",
        items=[dict(text="Pump and motor dealers", sentence=2), dict(text="Motor rewinding shops", sentence=2, delay=1.6), dict(text="1 machine free", sentence=3), dict(text="Rs 49-99 per machine per month", sentence=3, delay=1.4), dict(text="Near-zero cost to serve: runs on the phone", sentence=4)],
        visual="Two buyer chips (dealer, rewinding shop) with an arrow to a row of small machine icons. A price badge 'Rs 49-99 / machine / month' with '1 machine free' beside it. Last line: 'Near-zero serving cost'.",
        sfx=[dict(sentence=2, type="tick", note="dealers"), dict(sentence=2, delay=1.6, type="tick", note="rewinding shops"), dict(sentence=3, type="pop", note="free"), dict(sentence=3, delay=1.4, type="pop", note="price"), dict(sentence=4, type="tick", note="cost")],
        whoosh_in=True,
    ),
    dict(
        id="s10_close", type="card", title="Close",
        text="Kaan. Hear trouble before it stops the shop. Try it in thirty seconds at kaan-nine dot vercel dot app.",
        headline="Try it in 30 seconds", subline="kaan-nine.vercel.app",
        items=[dict(text="Hear trouble before it stops the shop", sentence=2), dict(text="kaan-nine.vercel.app", sentence=3)],
        visual="Kaan wordmark centred with a slow wave behind it. The URL kaan-nine.vercel.app large and legible, plus a QR-free clean layout. Optional small line: 'github.com/abhi-0404/kaan'. Hold the URL on screen for the last 4 seconds, gentle fade to black over the final 1.2 s.",
        sfx=[dict(sentence=1, type="lift", note="music lift, shimmer"), dict(sentence=3, type="pop", note="URL appears")],
        whoosh_in=True, tail=2.2,
    ),
]

# ---------------------------------------------------------------- helpers
def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stdout, r.stderr)
        raise SystemExit(f"failed: {cmd[:3]}")
    return r.stdout


def tts(name, text, voice):
    mp3 = os.path.join(VO_DIR, name + ".mp3")
    vtt = os.path.join(WORK, name + ".vtt")
    if not os.path.exists(mp3) or not os.path.exists(vtt):
        cmd = ["uvx", "--offline", "--from", "edge-tts", "edge-tts", "--voice", voice, "--rate=" + RATE,
               "--text", text, "--write-media", mp3, "--write-subtitles", vtt]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode != 0:
            r = subprocess.run([c for c in cmd if c != "--offline"], capture_output=True, text=True)
            if r.returncode != 0:
                print(r.stderr)
                raise SystemExit("edge-tts failed for " + name)
    dur = float(run([FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3]).strip())
    wav = os.path.join(WORK, name + ".wav")
    if not os.path.exists(wav):
        run([FFMPEG, "-y", "-v", "error", "-i", mp3, "-ar", "48000", "-ac", "1", wav])
    return mp3, wav, dur, parse_vtt(vtt)


def parse_vtt(path):
    def ts(s):
        h, m, rest = s.split(":")
        sec, ms = rest.split(",")
        return int(h) * 3600 + int(m) * 60 + int(sec) + int(ms) / 1000
    out = []
    for blk in open(path, encoding="utf-8").read().strip().split("\n\n"):
        ln = blk.strip().split("\n")
        m = re.match(r"(\S+) --> (\S+)", ln[1]) if len(ln) >= 3 else None
        if m:
            out.append(dict(start=ts(m.group(1)), end=ts(m.group(2)), text=" ".join(ln[2:])))
    return out


def r2(x):
    return round(x + 1e-9, 2)


def ceil1(x):
    return math.ceil(x * 10 - 1e-9) / 10


# ---------------------------------------------------------------- build
t = 0.0
scenes_out = []
storyboard = []
for sc in SCENES:
    sid = sc["id"]
    start = t
    sfx = []
    items_out = []
    narration = dict(lines=[])
    app = None

    if sc["type"] == "card":
        mp3, wav, dur, cues = tts(sid, sc["text"], VOICE)
        n_start = start + LEAD
        n_end = n_start + dur
        tail = sc.get("tail", TAIL)
        end = ceil1(n_end + tail - start) + start
        narration = dict(text=sc["text"], file=f"audio/vo/{sid}.mp3", voice=VOICE,
                         start=r2(n_start), end=r2(n_end),
                         start_in_scene=r2(LEAD), end_in_scene=r2(LEAD + dur),
                         sentences=[dict(text=c["text"], start=r2(n_start + c["start"]), end=r2(n_start + c["end"])) for c in cues])
        narration["lines"] = [dict(key="main", file=narration["file"], text=sc["text"], start=narration["start"], end=narration["end"], voice=VOICE)]
        def sent_t(i, delay=0.0):
            i = min(i, len(cues)) - 1
            return n_start + cues[i]["start"] + delay
        for it in sc["items"]:
            items_out.append(dict(text=it["text"], reveal=r2(sent_t(it["sentence"], it.get("delay", 0.0))), reveal_in_scene=r2(sent_t(it["sentence"], it.get("delay", 0.0)) - start)))
        for s in sc["sfx"]:
            sfx.append(dict(time=r2(sent_t(s["sentence"], s.get("delay", 0.0))), type=s["type"], note=s["note"]))
        if sc["whoosh_in"]:
            sfx.append(dict(time=r2(start), type="whoosh", note="transition in (sweep peaks at scene start)"))
        if sid == "s01_hook":
            sfx.append(dict(time=0.0, type="intro", note="soft opening swell"))
        if sid == "s10_close":
            sfx.append(dict(time=r2(end - 1.9), type="chime_close", note="final resolving chime"))
    else:
        lines = []
        cursor = None
        meta = {}
        for ln in sc["lines"]:
            voice = ln.get("voice", VOICE)
            mp3, wav, dur, cues = tts(f"{sid.split('_')[0]}{ln['key']}", ln["text"], voice)
            if "after" in ln:
                off = meta[ln["after"]][1] + ln["gap"]
            else:
                off = ln["offset"]
            meta[ln["key"]] = (off, off + dur)
            lines.append(dict(key=ln["key"], file=f"audio/vo/{sid.split('_')[0]}{ln['key']}.mp3", text=ln["text"], voice=voice,
                              start=r2(start + off), end=r2(start + off + dur), start_in_scene=r2(off), end_in_scene=r2(off + dur),
                              note=ln.get("note")))
        last_end = max(v[1] for v in meta.values())
        if sid == "s06_app_verdict":
            lang_hi = meta["v"][0] - 0.7
            lang_od = meta["v"][1] + 0.6
            dur_sc = ceil1(lang_od + 3.2)
            for ev in sc["events"]:
                if ev["t"] == "LANG_HI":
                    ev["t"] = r2(lang_hi)
                elif ev["t"] == "LANG_OD":
                    ev["t"] = r2(lang_od)
        else:
            dur_sc = sc["duration"]
        assert last_end + 0.6 <= dur_sc, (sid, last_end, dur_sc)
        end = start + dur_sc
        narration = dict(text=" ".join(l["text"] for l in lines), lines=lines,
                         start=lines[0]["start"], end=max(l["end"] for l in lines))
        for ev in sc["events"]:
            ev_out = dict(t_in_scene=r2(ev["t"]), time=r2(start + ev["t"]), action=ev["action"])
            if ev.get("sfx"):
                ev_out["sfx"] = ev["sfx"]
                if ev["sfx"] == "blip":
                    for k in range(4):
                        sfx.append(dict(time=r2(start + ev["t"] + 0.3 * k), type="blip", note=f"band {k + 1} turns red", idx=k))
                else:
                    sfx.append(dict(time=r2(start + ev["t"]), type=ev["sfx"], note=ev["action"]))
            app_events = app.setdefault("events", []) if app else None
            if app is None:
                app = dict(url="https://kaan-nine.vercel.app/?autodemo=1", viewport="portrait phone, e.g. 412x915 or 390x844", events=[])
            app["events"].append(ev_out)
        if sid == "s05_app_wobble_live":
            sfx.append(dict(time=r2(start + 8.0), type="riser", note="riser builds into Check now", dur=2.6))
        if sc["whoosh_in"]:
            sfx.append(dict(time=r2(start), type="whoosh", note="transition in (sweep peaks at scene start)"))
        items_out = []

    sfx.sort(key=lambda s: s["time"])
    scene = dict(
        id=sid, type=sc["type"], title=sc["title"],
        start=r2(start), end=r2(end), duration=r2(end - start),
        narration=narration,
        on_screen=dict(headline=sc["headline"], subline=sc["subline"], items=items_out, label=sc.get("label")),
        sfx=sfx,
    )
    if app:
        scene["app"] = app
    assert len(sc["headline"].split()) <= 6, sc["headline"]
    scenes_out.append(scene)
    storyboard.append(dict(
        id=sid, type=sc["type"], title=sc["title"], duration=r2(end - start),
        narration=narration["text"], headline=sc["headline"], subline=sc["subline"],
        visual_notes=sc["visual"],
        sfx_cues=[dict(offset=r2(s["time"] - start), type=s["type"], note=s["note"]) for s in sfx],
    ))
    t = end

total = r2(t)
timeline = dict(
    project="Kaan demo video, HackOdisha 6.0",
    contract=("All times are absolute seconds in the final mix (audio/mix.wav, 48 kHz stereo). "
              "The video must be exactly total_duration long. Scene start/end, on-screen item reveals and "
              "app events are the targets for the visuals."),
    sample_rate=48000, total_duration=total, voice=VOICE,
    spoken_verdict_voice=HI_VOICE,
    notes=[
        "The demo uses a synthetic sample fan, stated in the narration of s04 and in the lower-third label.",
        "No Odia (or-IN) neural voice exists in edge-tts, so the one spoken verdict line is Hindi (hi-IN-SwaraNeural) using the Hindi text from src/src/lib/diagnose.ts. The Odia text is shown on screen after it.",
        "Record the app screen silently: the spoken verdict is this pre-rendered voice-over, so mute or do not capture the app's own browser speech.",
        "app scenes: the recorder may cut or speed up waiting time (10 s checks, 8 s live window) so that each listed event lands at its time.",
    ],
    app_block=dict(start=scenes_out[3]["start"], end=scenes_out[5]["end"], duration=r2(scenes_out[5]["end"] - scenes_out[3]["start"])),
    scenes=scenes_out,
)
with open(os.path.join(VIDEO, "timeline.json"), "w", encoding="utf-8") as f:
    json.dump(timeline, f, indent=2, ensure_ascii=False)
with open(os.path.join(VIDEO, "storyboard.json"), "w", encoding="utf-8") as f:
    json.dump(dict(project="Kaan", target_url="https://kaan-nine.vercel.app", total_duration=total,
                   voice=VOICE, scenes=storyboard), f, indent=2, ensure_ascii=False)

print(f"total {total}s, app block {timeline['app_block']['duration']}s")
for s in scenes_out:
    print(f"{s['id']:24s} {s['start']:7.2f} -> {s['end']:7.2f}  ({s['duration']:5.2f})  narr {s['narration']['start']:.2f}-{s['narration']['end']:.2f}")
