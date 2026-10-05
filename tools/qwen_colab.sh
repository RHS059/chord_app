#!/usr/bin/env bash
# Serve a Qwen coding model from a Colab A100 (40 GB) as an OpenAI-compatible
# endpoint for extra agents. Sized for this Colab runtime: 1x A100 40 GB,
# 83.5 GB RAM, 235.7 GB disk. Agents in the same runtime call
# http://127.0.0.1:$PORT/v1.
#
# Usage (Colab cell or terminal):
#   bash qwen_colab.sh up        # install, download, start server (+ tunnel)
#   bash qwen_colab.sh status    # health, endpoint, GPU memory
#   bash qwen_colab.sh test      # chat + tool-call smoke test
#   bash qwen_colab.sh logs      # tail server and tunnel logs
#   bash qwen_colab.sh down      # stop server and tunnel
#   bash qwen_colab.sh clean     # stop, then delete model/env/caches made here
#
# Settings (environment variables):
#   PROFILE=qwen3-coder (default) | qwen25-coder
#   QWEN_HOME=/content/qwen       env, key, logs (and weights unless QWEN_CACHE)
#   QWEN_CACHE=<dir>              optional persistent weights dir, e.g. a mounted
#                                 /content/drive/MyDrive/qwen-cache; validated
#   PORT=8000  MAX_MODEL_LEN / MAX_NUM_SEQS override the profile defaults
#   TUNNEL=none (default) | cloudflared   (public URL; only if agents are remote)
#
# The API key is generated once, stored in $QWEN_HOME/api_key (mode 600) and
# shown by `up`/`status`. Never paste it into a shared channel or a commit.
set -euo pipefail

PROFILE="${PROFILE:-qwen3-coder}"
QWEN_HOME="${QWEN_HOME:-/content/qwen}"
QWEN_CACHE="${QWEN_CACHE:-$QWEN_HOME/models}"
PORT="${PORT:-8000}"
TUNNEL="${TUNNEL:-none}"
VLLM_VERSION="0.31.0"
PYTHON_VERSION="3.12"

log() { printf '[qwen] %s\n' "$*"; }
die() { printf '[qwen] ERROR: %s\n' "$*" >&2; exit 1; }

case "$PROFILE" in
  qwen3-coder)
    # Qwen3-Coder-30B-A3B (MoE, 3B active) 4-bit AWQ, 18.1 GB. Community
    # quantization of the official model; weights only, no remote code.
    REPO="cyankiwi/Qwen3-Coder-30B-A3B-Instruct-AWQ-4bit"
    REVISION="4bd30395b72ea6045edd04806c4fea448d4467b3"
    TOOL_PARSER="qwen3_coder"; DEFAULT_LEN=32768; DEFAULT_SEQS=4 ;;
  qwen25-coder)
    # Official Qwen2.5-Coder-32B-Instruct AWQ, 19.3 GB. Dense and slower;
    # use if the default profile misbehaves.
    REPO="Qwen/Qwen2.5-Coder-32B-Instruct-AWQ"
    REVISION="1ed0a6145da0ce550c628e8e8b678f51e695995d"
    TOOL_PARSER="hermes"; DEFAULT_LEN=16384; DEFAULT_SEQS=2 ;;
  *) die "unknown PROFILE=$PROFILE" ;;
esac
SERVED_NAME="$PROFILE"
MAX_MODEL_LEN="${MAX_MODEL_LEN:-$DEFAULT_LEN}"
MAX_NUM_SEQS="${MAX_NUM_SEQS:-$DEFAULT_SEQS}"
MODEL_DIR="$QWEN_CACHE/$SERVED_NAME-$REVISION"

ENV_DIR="$QWEN_HOME/venv"
LOG_DIR="$QWEN_HOME/logs"
KEY_FILE="$QWEN_HOME/api_key"
URL_FILE="$QWEN_HOME/public_url"
BIN_DIR="$QWEN_HOME/bin"
export UV_CACHE_DIR="$QWEN_HOME/cache/uv"
export HF_HOME="$QWEN_HOME/cache/hf"

pid_alive() { [[ -f "$1" ]] && kill -0 "$(cat "$1")" 2>/dev/null; }

install_env() {
  mkdir -p "$LOG_DIR" "$BIN_DIR" "$QWEN_CACHE"
  [[ -w "$QWEN_CACHE" ]] || die "weights dir $QWEN_CACHE is not writable"
  if ! command -v uv >/dev/null && [[ ! -x "$BIN_DIR/uv" ]]; then
    log "installing uv"
    curl -LsSf https://astral.sh/uv/install.sh | env UV_INSTALL_DIR="$BIN_DIR" UV_NO_MODIFY_PATH=1 sh >/dev/null
  fi
  export PATH="$BIN_DIR:$PATH"
  if [[ ! -x "$ENV_DIR/bin/vllm" ]]; then
    # Separate venv: vLLM pins its own torch; Colab's preinstalled torch is untouched.
    log "creating Python $PYTHON_VERSION env with vLLM $VLLM_VERSION (several minutes)"
    uv venv --quiet --python "$PYTHON_VERSION" "$ENV_DIR"
    uv pip install --quiet --python "$ENV_DIR/bin/python" \
      "vllm==$VLLM_VERSION" huggingface_hub
  fi
}

download_model() {
  if [[ -f "$MODEL_DIR/.complete" ]]; then
    log "model cached at $MODEL_DIR"
    return
  fi
  log "downloading $REPO@$REVISION"
  # Weights, configs and tokenizer only; repository Python files are skipped.
  "$ENV_DIR/bin/hf" download "$REPO" --revision "$REVISION" --local-dir "$MODEL_DIR" \
    --include "*.safetensors" --include "*.json" --include "*.txt" --include "*.jinja" >/dev/null
  touch "$MODEL_DIR/.complete"
}

api_key() {
  if [[ ! -s "$KEY_FILE" ]]; then
    (umask 077; python3 -c 'import secrets; print("sk-qwen-" + secrets.token_urlsafe(32))' > "$KEY_FILE")
  fi
  cat "$KEY_FILE"
}

start_server() {
  if pid_alive "$QWEN_HOME/vllm.pid"; then
    log "server already running (pid $(cat "$QWEN_HOME/vllm.pid"))"
    return
  fi
  log "starting vLLM: $SERVED_NAME, max_model_len=$MAX_MODEL_LEN, max_num_seqs=$MAX_NUM_SEQS"
  # Key via environment, not argv, so it does not appear in process listings.
  VLLM_API_KEY="$(api_key)" nohup "$ENV_DIR/bin/vllm" serve "$MODEL_DIR" \
    --served-model-name "$SERVED_NAME" \
    --host 127.0.0.1 --port "$PORT" \
    --max-model-len "$MAX_MODEL_LEN" --max-num-seqs "$MAX_NUM_SEQS" \
    --gpu-memory-utilization 0.90 --enable-prefix-caching \
    --enable-auto-tool-choice --tool-call-parser "$TOOL_PARSER" \
    > "$LOG_DIR/vllm.log" 2>&1 &
  echo $! > "$QWEN_HOME/vllm.pid"
  log "waiting for the model to load (first start compiles kernels; up to ~15 min)"
  for _ in $(seq 1 180); do
    if curl -fsS -m 5 -H "Authorization: Bearer $(api_key)" "http://127.0.0.1:$PORT/v1/models" >/dev/null 2>&1; then
      log "server ready"
      return
    fi
    if ! pid_alive "$QWEN_HOME/vllm.pid"; then
      echo "vLLM exited during startup; last log lines:" >&2
      tail -n 40 "$LOG_DIR/vllm.log" >&2
      die "if the log mentions memory or KV cache, retry with smaller MAX_MODEL_LEN / MAX_NUM_SEQS"
    fi
    sleep 5
  done
  echo "timed out waiting for vLLM; see $LOG_DIR/vllm.log" >&2
  exit 1
}

start_tunnel() {
  [[ "$TUNNEL" == "none" ]] && { rm -f "$URL_FILE"; return; }
  if pid_alive "$QWEN_HOME/tunnel.pid" && [[ -s "$URL_FILE" ]]; then
    log "tunnel already running"
    return
  fi
  if [[ ! -x "$BIN_DIR/cloudflared" ]]; then
    log "installing cloudflared"
    curl -fsSL -o "$BIN_DIR/cloudflared" \
      https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
    chmod +x "$BIN_DIR/cloudflared"
  fi
  rm -f "$URL_FILE"
  nohup "$BIN_DIR/cloudflared" tunnel --no-autoupdate --protocol http2 --url "http://127.0.0.1:$PORT" \
    > "$LOG_DIR/tunnel.log" 2>&1 &
  echo $! > "$QWEN_HOME/tunnel.pid"
  for _ in $(seq 1 60); do
    url=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$LOG_DIR/tunnel.log" | head -n1 || true)
    if [[ -n "$url" ]]; then
      echo "$url" > "$URL_FILE"
      log "tunnel up"
      return
    fi
    sleep 2
  done
  echo "tunnel did not report a URL; see $LOG_DIR/tunnel.log" >&2
  exit 1
}

show_endpoint() {
  local base="http://127.0.0.1:$PORT/v1"
  [[ -s "$URL_FILE" ]] && base="$(cat "$URL_FILE")/v1"
  cat <<EOF
------------------------------------------------------------
OpenAI-compatible endpoint
  base_url : $base
  model    : $SERVED_NAME
  api_key  : $(api_key)
  context  : $MAX_MODEL_LEN tokens, up to $MAX_NUM_SEQS concurrent requests
Keep the key private. A cloudflared URL changes on every restart.
------------------------------------------------------------
EOF
}

cmd_status() {
  if pid_alive "$QWEN_HOME/vllm.pid"; then log "vLLM pid $(cat "$QWEN_HOME/vllm.pid")"; else log "vLLM not running"; fi
  if pid_alive "$QWEN_HOME/tunnel.pid"; then log "tunnel pid $(cat "$QWEN_HOME/tunnel.pid")"; else log "tunnel not running"; fi
  if curl -fsS -m 5 -H "Authorization: Bearer $(api_key)" "http://127.0.0.1:$PORT/v1/models" >/dev/null 2>&1; then
    log "local health: OK"
  else
    log "local health: FAILING"
  fi
  if [[ -s "$URL_FILE" ]]; then
    if curl -fsS -m 15 -H "Authorization: Bearer $(api_key)" "$(cat "$URL_FILE")/v1/models" >/dev/null 2>&1; then
      log "public health: OK"
    else
      log "public health: FAILING (restart the tunnel with: bash $0 up)"
    fi
  fi
  nvidia-smi --query-gpu=name,memory.used,memory.total,utilization.gpu --format=csv,noheader || true
  show_endpoint
}

cmd_test() {
  local base="http://127.0.0.1:$PORT/v1"
  QWEN_KEY="$(api_key)" "$ENV_DIR/bin/python" - "$base" "$SERVED_NAME" <<'PY'
import json, os, sys, urllib.request

base, model = sys.argv[1], sys.argv[2]
def post(body):
    request = urllib.request.Request(
        f"{base}/chat/completions", data=json.dumps(body).encode(),
        headers={"Authorization": f"Bearer {os.environ['QWEN_KEY']}",
                 "Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=300) as response:
        return json.load(response)

reply = post({"model": model, "max_tokens": 200, "temperature": 0,
              "messages": [{"role": "user", "content":
                            "Write a Rust function that returns the larger of two i32 values. Code only."}]})
text = reply["choices"][0]["message"]["content"]
assert "fn" in text, text
print("chat: OK ->", text.strip().splitlines()[0])

tools = [{"type": "function", "function": {
    "name": "read_file", "description": "Read a file from the repository",
    "parameters": {"type": "object", "properties": {"path": {"type": "string"}},
                   "required": ["path"]}}}]
reply = post({"model": model, "max_tokens": 200, "temperature": 0, "tools": tools,
              "messages": [{"role": "user", "content": "Open src/sim.rs using the tool."}]})
calls = reply["choices"][0]["message"].get("tool_calls") or []
assert calls and calls[0]["function"]["name"] == "read_file", reply
print("tool call: OK ->", calls[0]["function"]["arguments"])
PY
}

cmd_down() {
  for name in tunnel vllm; do
    if pid_alive "$QWEN_HOME/$name.pid"; then
      kill "$(cat "$QWEN_HOME/$name.pid")" 2>/dev/null || true
      log "stopped $name"
    fi
    rm -f "$QWEN_HOME/$name.pid"
  done
  rm -f "$URL_FILE"
}

case "${1:-up}" in
  up)
    install_env
    download_model
    start_server
    start_tunnel
    show_endpoint
    ;;
  status) cmd_status ;;
  test) cmd_test ;;
  logs) tail -n 50 "$LOG_DIR/vllm.log" "$LOG_DIR/tunnel.log" 2>/dev/null || true ;;
  down) cmd_down ;;
  clean)
    cmd_down
    # Only what this script created; nothing else on the disk is touched.
    rm -rf "${QWEN_HOME:?}/models" "${QWEN_HOME:?}/venv" "${QWEN_HOME:?}/cache" "${QWEN_HOME:?}/logs"
    log "removed models, env, caches and logs under $QWEN_HOME (key and any external QWEN_CACHE kept)"
    ;;
  *) echo "usage: bash $0 {up|status|test|logs|down|clean}" >&2; exit 2 ;;
esac
