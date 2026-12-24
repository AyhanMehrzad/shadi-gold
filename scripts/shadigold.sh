#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${SHADIGOLD_DIR:-/opt/lampp/htdocs/shadi-gold}"
PID_FILE="$PROJECT_DIR/data/server.pid"
LOG_FILE="$PROJECT_DIR/data/server.log"
PORT_VAL="${PORT:-3000}"

cd "$PROJECT_DIR"
mkdir -p "$PROJECT_DIR/data"

is_running() {
  if [[ -f "$PID_FILE" ]]; then
    local pid
    pid="$(cat "$PID_FILE" 2>/dev/null || true)"
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      return 0
    fi
  fi
  return 1
}

ensure_build() {
  if [[ ! -f "$PROJECT_DIR/dist/index.html" ]]; then
    echo "Building SHADIGOLD storefront bundle..."
    npm run build
  fi
}

cmd="${1:-start}"

case "$cmd" in
  start)
    ensure_build
    echo "Starting SHADIGOLD at http://localhost:$PORT_VAL (Admin: http://localhost:$PORT_VAL/admin)"
    exec node "$PROJECT_DIR/server/index.js"
    ;;
  bg)
    ensure_build
    if is_running; then
      echo "SHADIGOLD is already running (PID $(cat "$PID_FILE")) at http://localhost:$PORT_VAL"
      exit 0
    fi
    setsid nohup node "$PROJECT_DIR/server/index.js" > "$LOG_FILE" 2>&1 < /dev/null &
    echo $! > "$PID_FILE"
    sleep 1
    if is_running; then
      echo "SHADIGOLD started in background (PID $(cat "$PID_FILE"))"
      echo "  Storefront : http://localhost:$PORT_VAL"
      echo "  Admin Panel: http://localhost:$PORT_VAL/admin"
      echo "  Logs       : $LOG_FILE"
    else
      echo "Failed to start SHADIGOLD. Check $LOG_FILE"
      exit 1
    fi
    ;;
  stop)
    if is_running; then
      pid="$(cat "$PID_FILE")"
      kill "$pid" 2>/dev/null || true
      rm -f "$PID_FILE"
      echo "SHADIGOLD stopped (PID $pid)."
    else
      rm -f "$PID_FILE"
      echo "SHADIGOLD background server is not running."
    fi
    ;;
  restart)
    "$0" stop || true
    "$0" bg
    ;;
  build)
    npm run build
    ;;
  dev)
    echo "Starting SHADIGOLD backend (3000) + Vite dev server (5173)..."
    node "$PROJECT_DIR/server/index.js" &
    BACK_PID=$!
    trap 'kill $BACK_PID 2>/dev/null || true' EXIT INT TERM
    npm run dev:client
    ;;
  status)
    if is_running; then
      echo "SHADIGOLD is RUNNING (PID $(cat "$PID_FILE"))"
      echo "  Storefront : http://localhost:$PORT_VAL"
      echo "  Admin Panel: http://localhost:$PORT_VAL/admin"
    else
      echo "SHADIGOLD background server is STOPPED."
    fi
    ;;
  logs)
    tail -n 50 -f "$LOG_FILE"
    ;;
  dir)
    echo "$PROJECT_DIR"
    ;;
  help|-h|--help)
    echo "Usage: shadigold [start|bg|stop|restart|build|dev|status|logs|dir]"
    ;;
  *)
    echo "Unknown command: $cmd"
    echo "Usage: shadigold [start|bg|stop|restart|build|dev|status|logs|dir]"
    exit 1
    ;;
esac
