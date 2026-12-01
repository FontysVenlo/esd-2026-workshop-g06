#!/usr/bin/env python3
from concurrent.futures import ThreadPoolExecutor, wait
import json
import shutil
import signal
import sys
import time
import urllib.error
import urllib.request

SUBNET = "10.1.0.{}"
PORT = 3000
PATH = "/group"
COUNT = 40
INTERVAL = 2.0

COLORS = {
    "SUCCESS": "\033[92m",
    "ERROR": "\033[93m",
    "UNREACHABLE": "\033[91m",
}
RESET = "\033[0m"
BOLD = "\033[1m"


def check_node(i: int) -> tuple[int, str]:
  url = f"http://{SUBNET.format(i)}:{PORT}{PATH}"
  try:
    resp = urllib.request.urlopen(url, timeout=INTERVAL)
  except urllib.error.HTTPError:
    return i, "ERROR"
  except Exception:
    return i, "UNREACHABLE"

  try:
    with resp:
      if not (200 <= resp.status < 300):
        return i, "ERROR"
      data = json.loads(resp.read().decode("utf-8"))
      if (
          isinstance(data, dict)
          and type(data.get("group")) is int
          and data["group"] == i
      ):
        return i, "SUCCESS"
      return i, "ERROR"
  except Exception:
    return i, "ERROR"


def render(results: dict[int, str]) -> None:
  width, _ = shutil.get_terminal_size((80, 24))
  inner_width = 25  # " Machine #40 UNREACHABLE "
  cols = max(1, (width - 1) // (inner_width + 1))

  counts = {"SUCCESS": 0, "ERROR": 0, "UNREACHABLE": 0}
  for status in results.values():
    counts[status] += 1

  header = (
      f"{BOLD}Nodes ({time.strftime('%H:%M:%S')}){RESET}  "
      f"{COLORS['SUCCESS']}SUCCESS: {counts['SUCCESS']}{RESET} | "
      f"{COLORS['ERROR']}ERROR: {counts['ERROR']}{RESET} | "
      f"{COLORS['UNREACHABLE']}UNREACHABLE: {counts['UNREACHABLE']}{RESET}"
  )

  hline = "+" + "+".join(["-" * inner_width] * cols) + "+"
  lines = [header, hline]

  for start_idx in range(1, COUNT + 1, cols):
    cells = []
    for offset in range(cols):
      i = start_idx + offset
      if i <= COUNT:
        status = results[i]
        cells.append(f"| Machine #{i:<2} {COLORS[status]}{status:<11}{RESET} ")
      else:
        cells.append("|" + " " * inner_width)
    lines.append("".join(cells) + "|")
    lines.append(hline)

  sys.stdout.write("\033[H" + "\n".join(lines) + "\033[J")
  sys.stdout.flush()


def main() -> None:
  last_results = {i: "UNREACHABLE" for i in range(1, COUNT + 1)}
  signal.signal(signal.SIGWINCH, lambda *_: render(last_results))

  sys.stdout.write("\033[2J\033[?25l")
  sys.stdout.flush()

  pool = ThreadPoolExecutor(max_workers=COUNT)
  try:
    while True:
      start = time.monotonic()
      futures = {pool.submit(check_node, i): i for i in range(1, COUNT + 1)}
      done, _ = wait(futures, timeout=INTERVAL)

      results = {i: "UNREACHABLE" for i in range(1, COUNT + 1)}
      for fut in done:
        try:
          idx, status = fut.result()
          results[idx] = status
        except Exception:
          pass

      last_results = results
      render(results)

      elapsed = time.monotonic() - start
      if elapsed < INTERVAL:
        time.sleep(INTERVAL - elapsed)
  except KeyboardInterrupt:
    pass
  finally:
    sys.stdout.write("\033[?25h\n")
    sys.stdout.flush()
    pool.shutdown(wait=False, cancel_futures=True)


if __name__ == "__main__":
  main()