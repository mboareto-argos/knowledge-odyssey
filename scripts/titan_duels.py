"""Train the Duelling Heads' variants (ADR 0036, docs/proposals/w2-hydra-adaptive.md, section 8.2).

Small character-level GPTs on tiny Shakespeare, one change at a time from one
base, on the same split, budget and seeds. It needs PyTorch and the corpus of
Karpathy's lecture (input.txt, 1,115,394 characters), so neither CI nor
`check:data` runs it: scripts/titan-data.ts reads the JSON it writes.

    python scripts/titan_duels.py path/to/input.txt scripts/data/titan-duels.json

About ten minutes on an Apple M5's GPU. Losses move in the third decimal
between devices and PyTorch versions; the kit's claims rest on wider gaps.
"""

import json
import math
import sys
import time
from pathlib import Path

import torch
import torch.nn as nn
import torch.nn.functional as F

T, BATCH, STEPS, EVERY, SEEDS = 128, 32, 1000, 100, (1, 2, 3)
BASE = {"C": 128, "h": 4, "L": 4, "positions": "learned", "norm": "pre", "residuals": True, "rate": 1e-3}
VARIANTS = {
    "base": {},
    "noResiduals": {"residuals": False},
    "sinusoidal": {"positions": "sinusoidal"},
    "sinusoidalScaled": {"positions": "sinusoidalScaled"},
    "noPositions": {"positions": "none"},
    "postLn": {"norm": "post"},
    "preLnFast": {"rate": 3e-3},
    "postLnFast": {"norm": "post", "rate": 3e-3},
    "oneHead": {"h": 1},
    "wide": {"L": 2, "C": 180},
    "deep": {"L": 8, "C": 92},
}


class Block(nn.Module):
    def __init__(self, c):
        super().__init__()
        C = c["C"]
        self.c = c
        self.qkv, self.proj = nn.Linear(C, 3 * C, bias=False), nn.Linear(C, C)
        self.mlp = nn.Sequential(nn.Linear(C, 4 * C), nn.ReLU(), nn.Linear(4 * C, C))
        self.norm1, self.norm2 = nn.LayerNorm(C), nn.LayerNorm(C)

    def attend(self, x):
        B, t, C = x.shape
        q, k, v = self.qkv(x).view(B, t, 3, self.c["h"], C // self.c["h"]).permute(2, 0, 3, 1, 4)
        out = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        return self.proj(out.transpose(1, 2).reshape(B, t, C))

    def forward(self, x):
        keep = 1 if self.c["residuals"] else 0
        if self.c["norm"] == "pre":
            x = keep * x + self.attend(self.norm1(x))
            return keep * x + self.mlp(self.norm2(x))
        x = self.norm1(keep * x + self.attend(x))
        return self.norm2(keep * x + self.mlp(x))


class GPT(nn.Module):
    def __init__(self, c, vocabulary):
        super().__init__()
        C = c["C"]
        self.c = c
        self.tokens = nn.Embedding(vocabulary, C)
        if c["positions"] == "learned":
            self.places = nn.Embedding(T, C)
        elif c["positions"] != "none":
            at, rate = torch.arange(T)[:, None], torch.exp(torch.arange(0, C, 2) * (-math.log(10000) / C))
            waves = torch.zeros(T, C)
            waves[:, 0::2], waves[:, 1::2] = torch.sin(at * rate), torch.cos(at * rate)
            self.register_buffer("waves", waves)
        self.blocks = nn.Sequential(*[Block(c) for _ in range(c["L"])])
        # Pre-LN needs a last norm before the head; post-LN ends on one.
        self.norm = nn.LayerNorm(C) if c["norm"] == "pre" else nn.Identity()
        self.head = nn.Linear(C, vocabulary)
        self.apply(lambda m: nn.init.normal_(m.weight, 0, 0.02) if isinstance(m, (nn.Linear, nn.Embedding)) else None)

    def forward(self, ids):
        x, how = self.tokens(ids), self.c["positions"]
        if how == "learned":
            x = x + self.places.weight[: ids.shape[1]]
        elif how == "sinusoidal":
            x = x + self.waves[: ids.shape[1]]
        elif how == "sinusoidalScaled":  # as in the 2017 paper: embeddings times the square root of C
            x = x * self.c["C"] ** 0.5 + self.waves[: ids.shape[1]]
        return self.head(self.norm(self.blocks(x)))


def main():
    device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
    text = Path(sys.argv[1]).read_text(encoding="utf-8")
    chars = sorted(set(text))
    index = {ch: i for i, ch in enumerate(chars)}
    data = torch.tensor([index[ch] for ch in text])
    train, held = data[: int(0.9 * len(data))], data[int(0.9 * len(data)) :]

    def pairs(d, starts):
        return (torch.stack([d[i + k : i + k + T] for i in starts]).to(device) for k in (0, 1))

    def loss(model, xs, ys):
        return F.cross_entropy(model(xs).flatten(0, 1), ys.flatten())

    # The same 256 windows, evenly spread over the held-out text, judge every model.
    windows = [tuple(pairs(held, part)) for part in torch.linspace(0, len(held) - T - 1, 256).long().split(64)]

    @torch.no_grad()
    def judge(model):
        return round(sum(loss(model, *w).item() for w in windows) / len(windows), 4)

    runs = []
    for seed in SEEDS:
        for name, change in VARIANTS.items():
            c = {**BASE, **change}
            torch.manual_seed(seed)
            model, draws = GPT(c, len(chars)).to(device), torch.Generator().manual_seed(seed)
            opt = torch.optim.AdamW(model.parameters(), lr=c["rate"])
            held_out, start = [judge(model)], time.time()
            for step in range(1, STEPS + 1):
                step_loss = loss(model, *pairs(train, torch.randint(len(train) - T, (BATCH,), generator=draws)))
                opt.zero_grad(set_to_none=True)
                step_loss.backward()
                opt.step()
                if step % EVERY == 0:
                    held_out.append(judge(model))
            runs.append({"variant": name, "seed": seed, "params": sum(p.numel() for p in model.parameters()), "loss": held_out, "seconds": round(time.time() - start, 1)})
            print(runs[-1], flush=True)
    about = {"torch": torch.__version__, "device": device, "steps": STEPS, "every": EVERY, "batch": BATCH, "context": T}
    Path(sys.argv[2]).write_text(json.dumps({"about": about, "runs": runs}) + "\n")


main()
