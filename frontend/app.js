const state = {
  host: createClientState("host")
};

function createClientState(prefix) {
  return {
    prefix,
    socket: null,
    currentQuestionIndex: null,
    matchId: null,
    selectedIndex: null,
    questionStartAt: null,
    timeLimitMs: 15000,
    countdownTimer: null
  };
}

function qs(id) {
  return document.getElementById(id);
}

function toWsUrl(baseUrl) {
  if (baseUrl.startsWith("https://")) return baseUrl.replace("https://", "wss://");
  if (baseUrl.startsWith("http://")) return baseUrl.replace("http://", "ws://");
  return baseUrl;
}

function log(prefix, message) {
  const logEl = qs(`${prefix}Log`);
  const entry = typeof message === "string" ? message : JSON.stringify(message, null, 2);
  logEl.textContent = `[${new Date().toLocaleTimeString()}] ${entry}\n` + logEl.textContent;
}

function setStatus(prefix, value) {
  qs(`${prefix}Status`).textContent = value;
}

function connect(prefix) {
  const token = qs(`${prefix}Token`).value.trim();
  const baseUrl = qs("baseUrl").value.trim();
  const roomId = qs("roomId").value.trim();

  if (!token || !roomId || !baseUrl) {
    alert("Base URL, Room ID, and token are required.");
    return;
  }

  const wsUrl = `${toWsUrl(baseUrl)}/api/v1/rooms/${roomId}/connect?token=${encodeURIComponent(token)}`;
  const socket = new WebSocket(wsUrl);
  state[prefix].socket = socket;

  setStatus(prefix, "Connecting...");

  socket.addEventListener("open", () => {
    setStatus(prefix, "Connected");
    log(prefix, "WebSocket connected");
  });

  socket.addEventListener("close", () => {
    setStatus(prefix, "Disconnected");
    log(prefix, "WebSocket closed");
  });

  socket.addEventListener("error", () => {
    setStatus(prefix, "Error");
    log(prefix, "WebSocket error");
  });

  socket.addEventListener("message", (event) => {
    try {
      const data = JSON.parse(event.data);
      handleMessage(prefix, data);
    } catch (error) {
      log(prefix, `Malformed message: ${event.data}`);
    }
  });
}

function send(prefix, payload) {
  const socket = state[prefix].socket;
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    alert(`${prefix} socket is not connected.`);
    return;
  }
  socket.send(JSON.stringify(payload));
}

function handleMessage(prefix, data) {
  log(prefix, data);

  if (data.type === "room_state") {
    state[prefix].matchId = data.state.matchId;
    state[prefix].currentQuestionIndex = data.state.currentQuestionIndex;
    updateHeaderState(data.state);
  }

  if (data.type === "match_started") {
    state[prefix].matchId = data.matchId;
    updateHeaderState({
      matchId: data.matchId,
      status: "active",
      currentQuestionIndex: 0,
      timeRemaining: null
    });
  }

  if (data.type === "question") {
    state[prefix].currentQuestionIndex = data.questionIndex;
    state[prefix].matchId = data.matchId || state[prefix].matchId;
    state[prefix].questionStartAt = Date.now();
    state[prefix].timeLimitMs = (data.timeLimit ?? 15) * 1000;
    state[prefix].selectedIndex = null;
    updateSelectedIndex(prefix, null);
    startCountdown(prefix, data.timeRemaining ?? state[prefix].timeLimitMs);
    renderQuestion(prefix, data);
    updateHeaderState({
      matchId: data.matchId,
      status: "active",
      currentQuestionIndex: data.questionIndex,
      timeRemaining: data.timeRemaining
    });
  }

  if (data.type === "question_result") {
    stopCountdown(prefix);
    updateLeaderboard(data.leaderboard, null);
  }

  if (data.type === "match_completed") {
    stopCountdown(prefix);
    updateLeaderboard(data.finalLeaderboard, data.winnerId);
    updateHeaderState({
      matchId: data.matchId,
      status: "completed",
      currentQuestionIndex: null,
      timeRemaining: 0
    });
  }
}

function renderQuestion(prefix, data) {
  const meta = qs(`${prefix}QuestionMeta`);
  const text = qs(`${prefix}QuestionText`);
  const options = qs(`${prefix}Options`);
  options.innerHTML = "";

  meta.textContent = `Q${data.questionIndex + 1} | Time remaining: ${data.timeRemaining ?? "?"} ms`;
  text.textContent = data.question.question_text ?? "-";

  data.question.options.forEach((opt, index) => {
    const li = document.createElement("li");
    li.textContent = `${index}: ${opt}`;
    li.dataset.index = String(index);
    li.addEventListener("click", () => {
      state[prefix].selectedIndex = index;
      updateSelectedIndex(prefix, index);
      highlightSelectedOption(options, index);
    });
    options.appendChild(li);
  });
}

function updateSelectedIndex(prefix, index) {
  const selectedInput = qs(`${prefix}SelectedIndex`);
  if (!selectedInput) return;
  selectedInput.value = index === null ? "" : String(index);
}

function highlightSelectedOption(optionsEl, selectedIndex) {
  const children = Array.from(optionsEl.children);
  children.forEach((child) => {
    if (!(child instanceof HTMLElement)) return;
    const index = Number(child.dataset.index);
    child.classList.toggle("selected", index === selectedIndex);
  });
}

function startCountdown(prefix, initialMs) {
  stopCountdown(prefix);
  const timerEl = qs(`${prefix}Countdown`);
  if (!timerEl) return;

  const start = Date.now();
  const duration = Number.isFinite(initialMs) ? initialMs : state[prefix].timeLimitMs;
  timerEl.textContent = `${Math.max(0, Math.ceil(duration / 1000))}s`;

  state[prefix].countdownTimer = window.setInterval(() => {
    const elapsed = Date.now() - start;
    const remaining = Math.max(0, duration - elapsed);
    timerEl.textContent = `${Math.ceil(remaining / 1000)}s`;
    if (remaining <= 0) {
      stopCountdown(prefix);
    }
  }, 200);
}

function stopCountdown(prefix) {
  const timerId = state[prefix].countdownTimer;
  if (timerId) {
    clearInterval(timerId);
    state[prefix].countdownTimer = null;
  }
}

function updateHeaderState(payload) {
  if (!payload) return;

  const matchIdEl = qs("matchId");
  const statusEl = qs("matchStatus");
  const questionCounterEl = qs("questionCounter");
  const timeRemainingEl = qs("timeRemaining");

  if (matchIdEl) matchIdEl.textContent = payload.matchId ?? "-";
  if (statusEl && payload.status) statusEl.textContent = payload.status;

  if (questionCounterEl) {
    questionCounterEl.textContent =
      payload.currentQuestionIndex === null || payload.currentQuestionIndex === undefined
        ? "-"
        : `#${payload.currentQuestionIndex + 1}`;
  }

  if (timeRemainingEl) {
    timeRemainingEl.textContent =
      payload.timeRemaining === null || payload.timeRemaining === undefined
        ? "-"
        : `${payload.timeRemaining} ms`;
  }
}

function updateLeaderboard(entries, winnerId) {
  const container = qs("leaderboardBody");
  if (!container) return;

  if (!entries || entries.length === 0) {
    container.textContent = "No data yet.";
    return;
  }

  container.innerHTML = "";
  entries.forEach((entry, index) => {
    const row = document.createElement("div");
    const isWinner = winnerId && entry.userId === winnerId;
    row.className = `leaderboard-row${isWinner ? " winner" : ""}`;
    row.innerHTML = `
      <span>#${index + 1} ${entry.userId}${isWinner ? " (Winner)" : ""}</span>
      <span>${entry.score}</span>
    `;
    container.appendChild(row);
  });
}

function bind() {
  qs("hostConnect").addEventListener("click", () => connect("host"));

  qs("hostJoin").addEventListener("click", () => send("host", { type: "join" }));

  qs("hostStartMatch").addEventListener("click", () => {
    send("host", {
      type: "start_match",
      questionCount: Number(qs("hostQuestionCount").value),
      difficulty: qs("hostDifficulty").value.trim(),
      category: qs("hostCategory").value.trim()
    });
  });

  qs("hostSubmitAnswer").addEventListener("click", () => {
    if (state.host.selectedIndex === null) {
      alert("Select an option first.");
      return;
    }
    const responseTimeMs = state.host.questionStartAt
      ? Math.max(0, Date.now() - state.host.questionStartAt)
      : 0;
    send("host", {
      type: "submit_answer",
      questionIndex: state.host.currentQuestionIndex ?? 0,
      selectedIndex: state.host.selectedIndex,
      responseTimeMs
    });
  });

}

bind();
