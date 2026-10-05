#!/usr/bin/env bash
# Serve a Qwen coding model on this Colab runtime as a local OpenAI-compatible
# endpoint for extra agents running on the same machine. Sized for: 1x A100
# 40 GB, 83.5 GB RAM, 235.7 GB disk. Agents call http://127.0.0.1:$PORT/v1
# (any API key string is accepted; the server listens on localhost only).
#
# Usage:
#   bash qwen_colab.sh up        # install, download, start the server
#   bash qwen_colab.sh status    # health, endpoint, GPU memory
#   bash qwen_colab.sh test      # chat + tool-call smoke test
#   bash qwen_colab.sh logs      # tail the server log
#   bash qwen_colab.sh down      # stop the server
#   bash qwen_colab.sh clean     # stop, then delete model/env/caches made here
#
# Settings (environment variables):
#   PROFILE=qwen3-coder (default) | qwen25-coder
#   QWEN_HOME=/content/qwen       env and logs (and weights unless QWEN_CACHE)
#   QWEN_CACHE=<dir>              optional persistent weights dir, e.g. a mounted
#                                 /content/drive/MyDrive/qwen-cache
#   PORT=8000  MAX_MODEL_LEN / MAX_NUM_SEQS override the profile defaults
set -euo pipefail

PROFILE="${PROFILE:-qwen3-coder}"
QWEN_HOME="${QWEN_HOME:-/content/qwen}"
QWEN_CACHE="${QWEN_CACHE:-$QWEN_HOME/models}"
PORT="${PORT:-8000}"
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
BIN_DIR="$QWEN_HOME/bin"
PID_FILE="$QWEN_HOME/vllm.pid"
BASE_URL="http://127.0.0.1:$PORT/v1"
export UV_CACHE_DIR="$QWEN_HOME/cache/uv"
export HF_HOME="$QWEN_HOME/cache/hf"

pid_alive() { [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; }
healthy() { curl -fsS -m 5 "$BASE_URL/models" >/dev/null 2>&1; }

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
      "vllm==$VLLM_VERSION" huggingface_hub ninja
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

start_server() {
  if pid_alive; then
    log "server already running (pid $(cat "$PID_FILE"))"
    return
  fi
  log "starting vLLM: $SERVED_NAME, max_model_len=$MAX_MODEL_LEN, max_num_seqs=$MAX_NUM_SEQS"
  # The venv's bin must be on PATH: FlashInfer JIT-compiles kernels with the
  # venv's ninja and fails with FileNotFoundError otherwise.
  PATH="$ENV_DIR/bin:$PATH" nohup "$ENV_DIR/bin/vllm" serve "$MODEL_DIR" \
    --served-model-name "$SERVED_NAME" \
    --host 127.0.0.1 --port "$PORT" \
    --max-model-len "$MAX_MODEL_LEN" --max-num-seqs "$MAX_NUM_SEQS" \
    --gpu-memory-utilization 0.90 --enable-prefix-caching \
    --enable-auto-tool-choice --tool-call-parser "$TOOL_PARSER" \
    > "$LOG_DIR/vllm.log" 2>&1 &
  echo $! > "$PID_FILE"
  log "waiting for the model to load (first start compiles kernels; up to ~15 min)"
  for _ in $(seq 1 180); do
    if healthy; then
      log "server ready"
      return
    fi
    if ! pid_alive; then
      echo "vLLM exited during startup; last log lines:" >&2
      tail -n 40 "$LOG_DIR/vllm.log" >&2
      die "if the log mentions memory or KV cache, retry with smaller MAX_MODEL_LEN / MAX_NUM_SEQS"
    fi
    sleep 5
  done
  die "timed out waiting for vLLM; see $LOG_DIR/vllm.log"
}

show_endpoint() {
  cat <<EOF
------------------------------------------------------------
OpenAI-compatible endpoint (this machine only)
  base_url : $BASE_URL
  model    : $SERVED_NAME
  api_key  : any non-empty string (not checked)
  context  : $MAX_MODEL_LEN tokens, up to $MAX_NUM_SEQS concurrent requests
------------------------------------------------------------
EOF
}

cmd_status() {
  if pid_alive; then log "vLLM pid $(cat "$PID_FILE")"; else log "vLLM not running"; fi
  if healthy; then log "health: OK"; else log "health: FAILING"; fi
  nvidia-smi --query-gpu=name,memory.used,memory.total,utilization.gpu --format=csv,noheader || true
  show_endpoint
}

cmd_test() {
  "$ENV_DIR/bin/python" - "$BASE_URL" "$SERVED_NAME" <<'PY'
import json, sys, urllib.request

base, model = sys.argv[1], sys.argv[2]
def post(body):
    request = urllib.request.Request(
        f"{base}/chat/completions", data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"})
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
  if pid_alive; then
    kill "$(cat "$PID_FILE")" 2>/dev/null || true
    log "stopped vLLM"
  fi
  rm -f "$PID_FILE"
}

case "${1:-up}" in
  up)
    install_env
    download_model
    start_server
    show_endpoint
    ;;
  status) cmd_status ;;
  test) cmd_test ;;
  logs) tail -n 50 "$LOG_DIR/vllm.log" 2>/dev/null || true ;;
  down) cmd_down ;;
  clean)
    cmd_down
    # Only what this script created; nothing else on the disk is touched.
    rm -rf "${QWEN_HOME:?}/models" "${QWEN_HOME:?}/venv" "${QWEN_HOME:?}/cache" "${QWEN_HOME:?}/logs"
    log "removed models, env, caches and logs under $QWEN_HOME (any external QWEN_CACHE kept)"
    ;;
  *) echo "usage: bash $0 {up|status|test|logs|down|clean}" >&2; exit 2 ;;
esac
