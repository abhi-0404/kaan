"""Synthetic fan recordings for trying the app without a real fan (upload flow).

Writes demo/audio/: fan-healthy-enrol.wav (20 s), fan-healthy-check.wav (10 s),
fan-imbalance-check.wav (10 s, 20 Hz wobble), fan-rubbing-check.wav (10 s, added high-pitched scrape).
Run: uv run --offline --no-project --with numpy==2.5.5 python -I tests/proxy/make_demo_wavs.py
"""
import wave
from pathlib import Path

import numpy as np

SR = 48000
ROT = 20.0  # rotation rate, Hz (1200 rpm)
OUT = Path("demo/audio")


def fan(seconds: float, seed: int, wobble: float = 0.0, rub: float = 0.0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(SR * seconds)
    t = np.arange(n) / SR
    # airflow: noise shaped to a broad hump around 1-3 kHz
    noise = rng.standard_normal(n)
    spec = np.fft.rfft(noise)
    f = np.fft.rfftfreq(n, 1 / SR)
    shape = 1 / (1 + ((f - 1800) / 1500) ** 2) + 0.15 / (1 + (f / 300) ** 2)
    air = np.fft.irfft(spec * shape, n)
    air /= np.abs(air).max()
    # motor hum and blade-pass tone (3 blades)
    hum = 0.08 * np.sin(2 * np.pi * 100 * t) + 0.05 * np.sin(2 * np.pi * 3 * ROT * t)
    am = 1 + wobble * np.sin(2 * np.pi * ROT * t)  # imbalance: loudness pulses once per turn
    x = air * am * 0.5 + hum
    if rub:
        scrape = rng.standard_normal(n)
        sspec = np.fft.rfft(scrape)
        sspec *= np.exp(-(((f - 6500) / 900) ** 2))
        x += rub * np.fft.irfft(sspec, n) / 40 * (1 + 0.8 * np.sin(2 * np.pi * ROT * t) ** 8)
    return 0.6 * x / np.abs(x).max()


def save(name: str, x: np.ndarray) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    print("wrote", OUT / name)


if __name__ == "__main__":
    save("fan-healthy-enrol.wav", fan(20, 1))
    save("fan-healthy-check.wav", fan(10, 2))
    save("fan-imbalance-check.wav", fan(10, 3, wobble=0.35))
    save("fan-rubbing-check.wav", fan(10, 4, rub=1.0))
