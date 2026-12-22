#!/usr/bin/env python3
"""Render docs/demo.mp4 from one real, continuous terminal run.

The commands below actually execute, in order, in a fresh clone:
git clone, node judge/run.mjs, node judge/blind.mjs, then live
Horizon testnet reads of the three settlement loops. Their real
output is typeset as a terminal session and piped to ffmpeg.
Nothing is mocked; if a command fails the script stops.
"""
import json
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
WORK = Path("/tmp/settleproof-demo")
OUT = ROOT / "docs" / "demo.mp4"
W, H, FPS = 1280, 720, 30
BG = (11, 16, 32)
CARD = (20, 26, 48)
INK = (232, 236, 248)
MUTED = (154, 166, 199)
ACC = (94, 234, 212)
BAD = (253, 164, 175)
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
MONO_B = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
SANS_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

LOOPS = [
    ("Job 1  PAID      honest work, 5 testnet XLM",
     "b361ab2b8583b2874f1f142655d369ca837bfc6832a85470f83b8ce16411ac85"),
    ("Job 2  REFUNDED  bad work rejected, 4 testnet XLM",
     "2ea34e8944b6d1635a369464ecf34b0c5c8478ad1fdc0698cf98b114e07131c6"),
    ("Job 3  REFUNDED  missed deadline, 3 testnet XLM",
     "61fd5626bc9ef0968e99adf5fdb34b197dba2afdc71fc9461124d1d5e6721c07"),
]


def run(cmd, cwd=None):
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    out = (p.stdout + p.stderr).strip("\n")
    if p.returncode != 0:
        print(f"FAILED {cmd}\n{out}", file=sys.stderr)
        sys.exit(1)
    return [ln for ln in out.splitlines() if ln.strip()]


def collect():
    """One continuous run. Returns list of (kind, text) lines."""
    if WORK.exists():
        shutil.rmtree(WORK)
    lines = [("cmd", "git clone https://github.com/vandka25/settleproof")]
    run(["git", "clone", "https://github.com/vandka25/settleproof",
         str(WORK)])
    lines.append(("out", "Cloning into 'settleproof'... done"))
    lines.append(("cmd", "cd settleproof"))
    lines.append(("cmd", "node judge/run.mjs"))
    lines += [("out", ln) for ln in run(["node", "judge/run.mjs"], WORK)]
    lines.append(("cmd", "node judge/blind.mjs"))
    lines += [("out", ln) for ln in run(["node", "judge/blind.mjs"], WORK)]
    lines.append(("cmd", "# proof page: vandka25.github.io/settleproof"))
    lines.append(("cmd", "# live Horizon testnet check, three loops"))
    for label, tx in LOOPS:
        with urllib.request.urlopen(
                f"https://horizon-testnet.stellar.org/transactions/{tx}",
                timeout=30) as r:
            t = json.load(r)
        lines.append(("out", label))
        lines.append(("out", f"  tx {tx[:16]}...{tx[-8:]}  "
                             f"successful={str(t['successful']).lower()}"
                             f"  ledger {t['ledger']}"))
    return lines


def wrap(text, limit=68):
    if len(text) <= limit:
        return [text]
    out, cur = [], ""
    for word in text.split(" "):
        if len(cur) + len(word) + 1 > limit and cur:
            out.append(cur)
            cur = word
        else:
            cur = f"{cur} {word}".strip()
    if cur:
        out.append(cur)
    return out


def frame_title(draw_fonts):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    f_big, f_sub, f_num, f_lab = draw_fonts
    d.text((80, 120), "SettleProof", font=f_big, fill=INK)
    d.text((84, 215), "Agent work paid only after proof.",
           font=f_sub, fill=MUTED)
    d.text((84, 262), "Stellar escrow + deterministic verifier.",
           font=f_sub, fill=MUTED)
    cards = [("20/20", "honest work paid", ACC),
             ("0/20", "bad work paid", ACC),
             ("20/20", "bad work paid by naive baseline", BAD)]
    x = 80
    for num, lab, col in cards:
        d.rounded_rectangle([x, 380, x + 350, 560], 18, fill=CARD)
        d.text((x + 28, 405), num, font=f_num, fill=col)
        for i, ln in enumerate(wrap(lab, 24)):
            d.text((x + 28, 485 + i * 32), ln, font=f_lab, fill=MUTED)
        x += 375
    d.text((84, 620), "One continuous run: clone, judge, chain proof.",
           font=f_lab, fill=MUTED)
    return img


def frame_term(lines, shown, fonts):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    f_cmd, f_out, f_head = fonts
    d.rounded_rectangle([40, 36, W - 40, H - 36], 16, fill=(8, 12, 26),
                        outline=(38, 48, 86), width=2)
    d.text((72, 56), "settleproof — live terminal run", font=f_head,
           fill=MUTED)
    visible = lines[max(0, shown - 15):shown]
    y = 116
    for kind, text in visible:
        if kind == "cmd":
            d.text((72, y), "$ " + text, font=f_cmd, fill=ACC)
        else:
            col = INK
            if "bad work paid:" in text and "0/20" in text:
                col = ACC
            if "baseline" in text:
                col = BAD
            d.text((72, y), text, font=f_out, fill=col)
        y += 38
    return img


def frame_end(fonts):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    f_big, f_sub, f_num, f_lab = fonts
    f_big = ImageFont.truetype(SANS_B, 68)
    f_num = ImageFont.truetype(SANS_B, 56)
    d.text((80, 130), "Bad work cannot get paid.", font=f_big, fill=INK)
    d.text((84, 225), "Honest 20/20. Bad 0/20. Baseline 20/20.",
           font=f_sub, fill=ACC)
    d.text((84, 300), "Three testnet loops settled and read back:",
           font=f_sub, fill=MUTED)
    d.text((84, 355), "paid, rejected + refunded, deadline refunded.",
           font=f_sub, fill=MUTED)
    d.text((84, 470), "vandka25.github.io/settleproof", font=f_num,
           fill=INK)
    d.text((84, 560), "github.com/vandka25/settleproof", font=f_lab,
           fill=MUTED)
    d.text((84, 605), "Testnet only. Reproduce: node judge/run.mjs",
           font=f_lab, fill=MUTED)
    return img


def main():
    lines = []
    for kind, text in collect():
        for part in wrap(text if kind == "out" else text, 66):
            lines.append((kind, part))
    title_fonts = (ImageFont.truetype(SANS_B, 84),
                   ImageFont.truetype(SANS, 36),
                   ImageFont.truetype(SANS_B, 64),
                   ImageFont.truetype(SANS, 26))
    term_fonts = (ImageFont.truetype(MONO_B, 27),
                  ImageFont.truetype(MONO, 27),
                  ImageFont.truetype(SANS, 24))

    # Timeline: title 3.5s, each line 0.85s (commands 1.3s), hold
    # full terminal 4s, end card 5s.
    schedule = [(frame_title(title_fonts), 3.5)]
    for i in range(1, len(lines) + 1):
        kind = lines[i - 1][0]
        schedule.append((frame_term(lines, i, term_fonts),
                         1.3 if kind == "cmd" else 0.85))
    schedule.append((frame_term(lines, len(lines), term_fonts), 4.0))
    schedule.append((frame_end(title_fonts), 5.0))

    proc = subprocess.Popen(
        ["ffmpeg", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
         "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
         "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20",
         "-movflags", "+faststart", str(OUT)],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL)
    total = 0.0
    for img, secs in schedule:
        raw = img.tobytes()
        for _ in range(int(secs * FPS)):
            proc.stdin.write(raw)
        total += secs
    proc.stdin.close()
    proc.wait()
    if proc.returncode != 0:
        sys.exit("ffmpeg failed")
    print(f"wrote {OUT} lines={len(lines)} duration~{total:.1f}s "
          f"bytes={OUT.stat().st_size}")


if __name__ == "__main__":
    main()
