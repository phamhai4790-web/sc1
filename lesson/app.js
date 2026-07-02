// ==========================================================================
// NOVASTARS DETECTIVE HUD INTERACTIVE CONTROLLER (V2.0)
// ==========================================================================

let lessonData = null;
let currentPhase = 1;
let totalPhases = 8;

// Timer State
let masterTimerInterval = null;
let masterTimeElapsed = 0; // seconds
let isTimerRunning = false;

// Audio Engine (Web Audio API)
let audioCtx = null;

function getAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

function playSynthSound(type) {
    try {
        const ctx = getAudioContext();
        const now = ctx.currentTime;
        
        if (type === 'tick') {
            // Short mechanical radar tick
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1000, now);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.05);
        } else if (type === 'sonar') {
            // Sonar ping sweep
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.3);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.4);
        } else if (type === 'success') {
            // Double tone major chime
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(523.25, now); // C5
            osc1.frequency.setValueAtTime(659.25, now + 0.1); // E5
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(783.99, now + 0.05); // G5
            
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            
            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(ctx.destination);
            
            osc1.start(now);
            osc1.stop(now + 0.35);
            osc2.start(now);
            osc2.stop(now + 0.35);
        } else if (type === 'buzzer') {
            // Severe low-frequency alert tone
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(120, now);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.linearRampToValueAtTime(0.001, now + 0.5);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.5);
        } else if (type === 'breath') {
            // Soft white noise-like breathing sound simulation
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(200, now);
            osc.frequency.linearRampToValueAtTime(100, now + 1.5);
            
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(300, now);
            filter.frequency.linearRampToValueAtTime(600, now + 0.8);
            filter.frequency.linearRampToValueAtTime(300, now + 1.5);
            
            gain.gain.setValueAtTime(0.01, now);
            gain.gain.linearRampToValueAtTime(0.08, now + 0.7);
            gain.gain.linearRampToValueAtTime(0.001, now + 1.5);
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            
            osc.start(now);
            osc.stop(now + 1.5);
        }
    } catch (e) {
        console.warn("Audio Context not allowed or initialized yet", e);
    }
}

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
    fetchLessonData();
    setupGlobalEventListeners();
    setupCanvasSignature();
});

// Fetch configuration JSON
function fetchLessonData() {
    fetch('lesson.json')
        .then(response => response.json())
        .then(data => {
            lessonData = data;
            initializeUI();
        })
        .catch(err => {
            console.error("Error loading lesson.json, falling back to static config", err);
            // Fallback content in case file fetch fails
            lessonData = fallbackStaticData;
            initializeUI();
        });
}

function initializeUI() {
    generateStepperDots();
    goToPhase(1);
    startMasterTimer();
    
    // Set static lesson values in header
    document.querySelector('.logo-text span').textContent = `CHUYÊN ÁN: ${lessonData.lesson_info.title.toUpperCase()} (${lessonData.lesson_info.code})`;
}

// Generate the stepper indicator top dots
function generateStepperDots() {
    const container = document.getElementById("phaseStepper");
    container.innerHTML = "";
    for (let i = 1; i <= totalPhases; i++) {
        const dot = document.createElement("span");
        dot.className = "step-dot";
        dot.title = `Phase ${i}: ${lessonData.phases[i-1].name}`;
        dot.addEventListener("click", () => {
            getAudioContext();
            goToPhase(i);
        });
        container.appendChild(dot);
    }
}

// Main Navigation Controller
function goToPhase(phaseIndex) {
    if (phaseIndex < 1 || phaseIndex > totalPhases) return;
    
    // Update active dots
    const dots = document.querySelectorAll(".step-dot");
    dots.forEach((dot, idx) => {
        dot.className = "step-dot";
        if (idx + 1 === phaseIndex) {
            dot.classList.add("active");
        } else if (idx + 1 < phaseIndex) {
            dot.classList.add("completed");
        }
    });
    
    // Hide all slide panes and show the selected one
    for (let i = 1; i <= totalPhases; i++) {
        const pane = document.getElementById(`pane-phase-${i}`);
        if (pane) pane.classList.add("hidden");
    }
    const targetPane = document.getElementById(`pane-phase-${phaseIndex}`);
    if (targetPane) targetPane.classList.remove("hidden");
    
    currentPhase = phaseIndex;
    
    // Update HUD titles
    const phaseInfo = lessonData.phases[phaseIndex - 1];
    document.getElementById("projPhaseTitle").textContent = `PHÂN CẢNH ${phaseIndex}: ${phaseInfo.name.toUpperCase()}`;
    document.getElementById("slideIndexText").textContent = `Hồ sơ ${phaseIndex} / ${totalPhases}`;
    document.getElementById("cockpitPhaseTitle").textContent = `${phaseIndex}. ${phaseInfo.name}`;
    
    // Play transition sound
    playSynthSound('sonar');
    
    // Initialize specific phase views
    initPhaseSpecificControls(phaseIndex);
    
    // Load Teacher guidance info
    loadTeacherGuidance(phaseIndex);
}

// Load phase content, rules, checklist info on Cockpit
function loadTeacherGuidance(phaseIndex) {
    const phaseInfo = lessonData.phases[phaseIndex - 1];
    const stepsList = document.getElementById("facilitationSteps");
    stepsList.innerHTML = "";
    
    // Fetch steps from blueprint instructions mapped manually based on 2A
    const stepsData = getStepsForPhase(phaseIndex);
    stepsData.forEach(step => {
        const li = document.createElement("li");
        li.textContent = step;
        stepsList.appendChild(li);
    });
    
    // Load checkpoints
    const checkpoint = lessonData.checkpoints.find(c => c.phase === phaseIndex) || {
        must_happen: "Học sinh tập trung quan sát màn hình điều tra và hợp tác.",
        failure_risk: "Học sinh lơ đãng, làm việc riêng.",
        recovery: "GV đặt câu hỏi chỉ định trực tiếp để định hướng lại."
    };
    document.getElementById("checkpointMust").textContent = checkpoint.must_happen;
    document.getElementById("checkpointRecovery").textContent = checkpoint.recovery;
    
    // Load Risks
    const risk = lessonData.risks[phaseIndex === 6 ? 0 : (phaseIndex === 7 ? 1 : 0)] || {
        title: "Lớp học mất tập trung",
        trigger: "Học sinh đùa giỡn hoặc thảo luận quá to ngoài tiến độ.",
        action: "GV sử dụng nhịp dừng dứt khoát hoặc chuông gõ để ổn định trật tự lớp."
    };
    document.getElementById("riskContent").querySelector("strong").textContent = `RỦI RO: ${risk.title.toUpperCase()}`;
    document.getElementById("riskTrigger").textContent = risk.trigger;
    document.getElementById("riskAction").textContent = risk.action;
    
    // Load Quick responses category for current phase
    loadQuickResponses(phaseIndex);
}

function getStepsForPhase(phaseIndex) {
    switch (phaseIndex) {
        case 1:
            return [
                "Yêu cầu học sinh mở phiếu học tập, định vị vùng tương tác C1-A.",
                "Đọc to thử thách so sánh độ dài đường thẳng X với các đáp án A/B/C.",
                "Yêu cầu học sinh biểu quyết khoanh đáp án cá nhân trước khi nghe thảo luận.",
                "Bấm nút 'TẬP HỢP BIỂU QUYẾT' trên màn hình để gây lung lay nhận thức tự nhiên."
            ];
        case 2:
            return [
                "Xác lập vai trò Thám tử tư duy của Đội Nova cho toàn lớp.",
                "Chỉ dẫn học sinh viết tên thám tử vào góc nhãn bìa Cột 1.",
                "Trình bày sơ đồ con rối với 3 sợi dây lực kéo S, I, N kéo Minh.",
                "Click vào các thẻ S, I, N trên màn hình để giải thích sơ lược biến số."
            ];
        case 3:
            return [
                "Giải thích quy chế game 9% Đơn Độc. Enforce im lặng tuyệt đối.",
                "Lần lượt bấm bắt đầu 3 tình huống. Mỗi lượt đếm ngược 5 giây làm bài độc lập.",
                "Học sinh khoanh Option 1 hoặc 2 vào bảng C1-B trước khi chuông hết giờ kêu.",
                "GV đối chất Peak cảm xúc ở cuối game: Hỏi về sự lưỡng lự khi thấy số đông hùa."
            ];
        case 4:
            return [
                "Yêu cầu thám tử thảo luận cặp đôi ngồi cạnh trong 2 phút về phản xạ cơ thể.",
                "Học sinh ghi nhận ít nhất 2 từ khóa sinh lý vào vùng C2-A trên phiếu.",
                "GV quét cơ thể trên màn hình projector, click để debrief nhanh các điểm Não, Tim, Tay."
            ];
        case 5:
            return [
                "Dẫn dắt phân tích: Vì sao câu 3 (group chat tẩy chay) kéo mạnh hơn câu 1?",
                "Gom cụm ý kiến học sinh (Sức nặng quan hệ, Độ gần không gian, Số lượng bạn kéo).",
                "Định danh chính thức mô hình S x I x N. Yêu cầu khoanh cẩm nang C2-B.",
                "Kích hoạt thử nghiệm KHIÊN TỰ CHỦ 3 GIÂY để học sinh thực hành hít thở sâu."
            ];
        case 6:
            return [
                "Đọc hồ sơ case study của Minh. Chia nhóm 4 tại chỗ thảo luận trong 5 phút.",
                "Nhóm cùng đánh giá S, I, N và phác thảo radar chart SIN tại vùng C2-C.",
                "Điều chỉnh đồ thị radar trên màn hình để phản ánh phân tích thực tế.",
                "Yêu cầu thám tử chốt đáp án kết luận can thiệp ghi vào phiếu C2-C."
            ];
        case 7:
            return [
                "Chuyển lớp sang không gian im lặng sâu (Silence-heavy).",
                "Bấm bắt đầu timer 5 phút đếm ngược suy ngẫm cá nhân tĩnh lặng.",
                "Học sinh viết 2 câu tự vấn và ký tên cam kết tự chủ thầm lặng vào thẻ C3-A.",
                "GV đứng im lặng cuối lớp giám sát, tuyệt đối không đi lại giảng giải lớn tiếng."
            ];
        case 8:
            return [
                "Hướng dẫn học sinh gấp đôi Thẻ tự chủ C3-A dọc theo nếp gấp nét đứt.",
                "Học sinh kẹp gọn gàng tấm thẻ thám tử bảo mật vào vở học của mình.",
                "Đọc thông điệp kết bài của thám tử. Tránh hô hào ồn ào.",
                "Nhấn nút 'ĐÓNG MÀN HÌNH' để giải phóng sự tập trung và kết thúc tiết học."
            ];
        default:
            return [];
    }
}

// Load dynamic rebuttals based on phase questions
function loadQuickResponses(phaseIndex) {
    const container = document.getElementById("rebuttalsContainer");
    const resultBox = document.getElementById("rebuttalResultBox");
    container.innerHTML = "";
    resultBox.classList.add("hidden");
    
    // Filter responses for current phase questions
    const questionRef = phaseIndex <= 3 ? "QUE-1" : "QUE-4";
    const responses = lessonData.teacher_responses.filter(r => r.question_ref === questionRef);
    
    if (responses.length === 0) {
        const p = document.createElement("p");
        p.className = "section-hint";
        p.textContent = "Không có gợi ý phản hồi đối chất cho phân cảnh này.";
        container.appendChild(p);
        return;
    }
    
    responses.forEach(resp => {
        const btn = document.createElement("button");
        btn.className = "rebuttal-btn";
        btn.textContent = `${resp.category}: "${resp.student_answer}"`;
        btn.addEventListener("click", () => {
            document.querySelectorAll(".rebuttal-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            
            // Show result
            document.getElementById("rebuttalCategory").textContent = resp.category;
            document.getElementById("rebuttalTeacherAction").textContent = resp.teacher_action;
            resultBox.classList.remove("hidden");
            
            playSynthSound('tick');
        });
        container.appendChild(btn);
    });
}

// Init Phase Specific States
function initPhaseSpecificControls(phaseIndex) {
    // Reset phase 1
    if (phaseIndex === 1) {
        document.getElementById("aschResults").classList.add("hidden");
        document.querySelectorAll(".option-line-btn").forEach(btn => btn.classList.remove("active"));
    }
    
    // Reset phase 2
    if (phaseIndex === 2) {
        resetPuppetInspection();
    }
    
    // Reset Phase 3 (9% Game)
    if (phaseIndex === 3) {
        init9PercentGame();
    }
    
    // Reset Phase 4 Scanner
    if (phaseIndex === 4) {
        resetBodyScanner();
    }
    
    // Reset Phase 5
    if (phaseIndex === 5) {
        initPhase5Matchmaker();
    }
    
    // Reset Phase 6
    if (phaseIndex === 6) {
        initPhase6Radar();
    }
    
    // Reset Phase 7
    if (phaseIndex === 7) {
        initPhase7Silence();
    }
}


/* ==========================================================================
   PHASE 1: ASCH VISUAL CHALLENGE
   ========================================================================== */
document.querySelectorAll(".option-line-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".option-line-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        
        // Show tension voting simulation
        document.getElementById("aschResults").classList.remove("hidden");
        playSynthSound('buzzer');
    });
});


/* ==========================================================================
   PHASE 2: PUPPET STRINGS
   ========================================================================== */
function resetPuppetInspection() {
    document.querySelectorAll(".puppet-string").forEach(str => str.classList.remove("glow"));
    document.querySelectorAll(".string-tag").forEach(tag => tag.classList.remove("active"));
    document.getElementById("puppetDetails").innerHTML = `
        <div class="inspect-placeholder">
            <i data-lucide="radio" class="sonar-radar"></i>
            <p>ĐANG CHỜ PHÂN TÍCH TÍN HIỆU...<br>Học sinh điền Tên Thám tử lên trang bìa Cột 1.</p>
        </div>
    `;
    lucide.createIcons();
}

// Setup inspection click listeners for puppet elements
document.querySelectorAll(".string-tag").forEach(tag => {
    tag.addEventListener("click", () => {
        const factor = tag.id.split("-")[1]; // S, I, or N
        inspectPuppetString(factor);
    });
});

function inspectPuppetString(factor) {
    // Toggle active state
    document.querySelectorAll(".puppet-string").forEach(str => str.classList.remove("glow"));
    document.querySelectorAll(".string-tag").forEach(t => t.classList.remove("active"));
    
    document.getElementById(`string-${factor}`).classList.add("glow");
    document.getElementById(`tag-${factor}`).classList.add("active");
    
    // Get card info
    const card = lessonData.cards.find(c => c.id === `CRD-${factor === 'S' ? 2 : (factor === 'I' ? 1 : 3)}`);
    
    const detailsContainer = document.getElementById("puppetDetails");
    detailsContainer.innerHTML = `
        <div class="inspection-card">
            <div class="card-title"><i data-lucide="shield-alert"></i> ${card.title.toUpperCase()}</div>
            <p class="card-desc">${card.text}</p>
        </div>
    `;
    lucide.createIcons();
    playSynthSound('tick');
}


/* ==========================================================================
   PHASE 3: 9% LONELINESS GAME
   ========================================================================== */
let gameTimer = null;
let gameTimeLeft = 5; // seconds
let gameScenarioIdx = 0;
const totalGameScenarios = 3; // SCN-2, SCN-3, SCN-4

function init9PercentGame() {
    gameScenarioIdx = 0;
    document.getElementById("crowdReveal").classList.add("hidden");
    loadGameScenario(0);
}

function loadGameScenario(idx) {
    if (idx >= totalGameScenarios) {
        // Game Finished -> Show Peak reflection prompt
        showGameConclusion();
        return;
    }
    
    const scenario = lessonData.scenarios[idx + 1]; // SCN-2 is index 1, etc.
    document.getElementById("gameScenarioId").textContent = `HỒ SƠ TÌNH HUỐNG: ${scenario.id}`;
    document.getElementById("gameScenarioText").textContent = scenario.text;
    document.getElementById("crowdReveal").classList.add("hidden");
    
    // Generate choice buttons
    const choicesBox = document.getElementById("gameChoices");
    choicesBox.innerHTML = "";
    Object.keys(scenario.choices).forEach(key => {
        const btn = document.createElement("button");
        btn.className = "choice-btn";
        btn.innerHTML = `<i data-lucide="crosshair"></i> <span>${scenario.choices[key]}</span>`;
        btn.addEventListener("click", () => {
            selectGameChoice(key);
        });
        choicesBox.appendChild(btn);
    });
    
    // Set active progress dots
    const dots = document.getElementById("gameProgress").querySelectorAll(".dot");
    dots.forEach((dot, dotIdx) => {
        dot.className = "dot";
        if (dotIdx === idx) dot.className = "dot active";
    });
    
    lucide.createIcons();
    startScenarioTimer();
}

function startScenarioTimer() {
    if (gameTimer) clearInterval(gameTimer);
    gameTimeLeft = 5;
    updateGameTimerUI();
    
    gameTimer = setInterval(() => {
        gameTimeLeft--;
        if (gameTimeLeft < 0) {
            clearInterval(gameTimer);
            // Time out -> Auto select Option 1 (Hùa theo) to simulate force
            selectGameChoice("1");
        } else {
            updateGameTimerUI();
            playSynthSound('tick');
        }
    }, 1000);
}

function updateGameTimerUI() {
    document.getElementById("gameCountdownText").textContent = `${gameTimeLeft}s`;
    
    // Update circular stroke offset
    const timerBar = document.getElementById("gameTimerBar");
    const radius = 45;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (gameTimeLeft / 5) * circumference;
    timerBar.style.strokeDashoffset = offset;
    
    if (gameTimeLeft <= 2) {
        timerBar.style.stroke = 'var(--color-orange)';
    } else {
        timerBar.style.stroke = 'var(--color-cyan)';
    }
}

function selectGameChoice(choiceKey) {
    if (gameTimer) clearInterval(gameTimer);
    
    // Play sound indicator
    playSynthSound('buzzer');
    
    // Trigger Crowd pressure reveal
    const scenario = lessonData.scenarios[gameScenarioIdx + 1];
    document.getElementById("revealPctText").textContent = scenario.crowd_pressure.split("%")[0] + "%";
    document.getElementById("revealDescText").textContent = scenario.crowd_pressure;
    
    const fill = document.getElementById("revealFill");
    fill.style.width = "0%";
    
    document.getElementById("crowdReveal").classList.remove("hidden");
    
    // Force browser repaint to trigger animation
    setTimeout(() => {
        const pct = parseInt(scenario.crowd_pressure.match(/\d+/)[0]);
        fill.style.width = `${pct}%`;
    }, 50);
}

document.getElementById("btnNextScenario").addEventListener("click", () => {
    gameScenarioIdx++;
    loadGameScenario(gameScenarioIdx);
});

function showGameConclusion() {
    const pane = document.getElementById("pane-phase-3");
    pane.innerHTML = `
        <div class="visual-challenge-container" style="grid-template-columns: 1fr;">
            <div class="investigation-report-panel" style="max-width: 600px; margin: 0 auto; text-align: center;">
                <div class="p-1-flash-warning" style="background: rgba(124, 58, 237, 0.1); border-color: rgba(124, 58, 237, 0.3); color: var(--color-purple); justify-content: center; font-size: 14px; margin-bottom: 20px;">
                    <i data-lucide="shield-alert"></i> ĐIỂM CỰC ĐỈNH CẢM XÚC: ĐỐI CHẤT PHẢN TƯ
                </div>
                <h2 style="font-size: 18px; margin-bottom: 15px; font-family: 'Space Grotesk', sans-serif;">Hồ sơ đối chất: ${lessonData.questions[1].text}</h2>
                <p style="margin-bottom: 20px; font-size: 13px; line-height: 1.6; color: var(--text-secondary);">
                    Khi thấy vạch cảnh báo áp lực đám đông lên tới <strong>85%, 88%, rồi 91%</strong>, 
                    chúng ta đã trải nghiệm phản xạ ngập ngừng sinh lý cực mạnh. Đóng thiết bị tranh luận, chuyển sang giải mã phản xạ cơ thể.
                </p>
                <button class="hud-action-btn" onclick="goToPhase(4)" style="margin: 0 auto;">Khảo sát tín hiệu thể chất <i data-lucide="chevron-right"></i></button>
            </div>
        </div>
    `;
    lucide.createIcons();
}


/* ==========================================================================
   PHASE 4:解密 BIỂU HIỆN CƠ THỂ
   ========================================================================== */
function resetBodyScanner() {
    document.querySelectorAll(".scanner-node").forEach(node => node.classList.remove("active"));
    document.getElementById("scannerTerminal").innerHTML = `
        <div class="terminal-row">
            <span class="term-prompt">&gt; NOVA_SYSTEM:</span>
            <span class="term-content text-blink">Đang chờ quét tín hiệu sinh lý...</span>
        </div>
    `;
}

document.querySelectorAll(".scanner-node").forEach(node => {
    node.addEventListener("click", () => {
        const part = node.id.split("-")[1]; // brain, heart, hand-r, hand-l
        triggerScannerDetails(part);
    });
});

function triggerScannerDetails(part) {
    document.querySelectorAll(".scanner-node").forEach(n => n.classList.remove("active"));
    
    let label = "";
    let alertText = "";
    let dataStream = "";
    
    if (part === 'brain') {
        document.getElementById("node-brain").classList.add("active");
        label = "NÃO BỘ (COGNITIVE CENTER)";
        alertText = "Tín hiệu lo âu xã hội (Social rejection fear)";
        dataStream = "Phát hiện xung kích kháng cự sự cô lập. Não bộ gửi tín hiệu phòng thủ, kích hoạt cảm giác lo lắng, ngập ngừng, sợ bị bạn bè đánh giá khác biệt.";
    } else if (part === 'heart') {
        document.getElementById("node-heart").classList.add("active");
        label = "TIM (CARDIO TELEMETRY)";
        alertText = "Rối loạn nhịp tim đột ngột (Tachycardia surge)";
        dataStream = "Nhịp tim tăng vọt lên 110 bpm. Hormones Cortisol tăng nhanh do áp lực đi ngược đa số 91%. Lồng ngực co thắt nhẹ.";
    } else {
        document.getElementById("node-hand-r").classList.add("active");
        document.getElementById("node-hand-l").classList.add("active");
        label = "BÀN TAY (TACTILE REFLEX)";
        alertText = "Đổ mồ hôi/Ngập ngừng cơ học (Tactile hesitation)";
        dataStream = "Ngón tay cầm bút khoanh đáp án ngập ngừng mất 3 giây. Đổ mồ hôi trộm bàn tay, rụt tay lại để tránh bị lộ lựa chọn khác biệt.";
    }
    
    const terminal = document.getElementById("scannerTerminal");
    terminal.innerHTML = `
        <div class="terminal-row">
            <span class="term-prompt">&gt; TÍN HIỆU PHÁT HIỆN:</span>
            <span class="term-content" style="color: var(--color-yellow); font-weight: bold;">${label}</span>
        </div>
        <div class="terminal-row">
            <span class="term-prompt">&gt; TRẠNG THÁI:</span>
            <span class="term-alert font-bold">${alertText}</span>
        </div>
        <div class="terminal-row">
            <span class="term-prompt">&gt; PHÂN TÍCH:</span>
            <span class="term-content">${dataStream}</span>
        </div>
        <div class="terminal-row">
            <span class="term-prompt">&gt; ACTION:</span>
            <span class="term-content" style="color: var(--color-green);">Ghi nhận 2 từ khóa sinh lý này vào mục C2-A của phiếu.</span>
        </div>
    `;
    playSynthSound('tick');
}


/* ==========================================================================
   PHASE 5: S-I-N MATCHMAKER & SHIELD
   ========================================================================== */
let matchedCount = 0;

function initPhase5Matchmaker() {
    matchedCount = 0;
    document.getElementById("frameworkReveal").classList.add("hidden");
    document.getElementById("matchmakerSection").classList.remove("hidden");
    
    // Reset dropzones text
    document.getElementById("zone-S").textContent = "Thả bằng chứng liên kết vào đây";
    document.getElementById("zone-I").textContent = "Thả bằng chứng liên kết vào đây";
    document.getElementById("zone-N").textContent = "Thả bằng chứng liên kết vào đây";
    
    // Clear styles
    document.querySelectorAll(".target-dropzone").forEach(z => {
        z.className = "target-dropzone";
        z.style.background = "";
    });
    
    // Enable evidence pool items
    const pool = document.getElementById("evidencePool");
    pool.innerHTML = `
        <div class="evidence-item" draggable="true" id="match-S" data-factor="S">
            <i data-lucide="users-2"></i>
            <span>Bạn thân kéo hùa nói tục (Độ gắn kết)</span>
        </div>
        <div class="evidence-item" draggable="true" id="match-I" data-factor="I">
            <i data-lucide="map-pin"></i>
            <span>Ngồi cạnh nhau/Group chat liên tục (Độ gần)</span>
        </div>
        <div class="evidence-item" draggable="true" id="match-N" data-factor="N">
            <i data-lucide="boxes"></i>
            <span>15 người rủ/89% bầu chọn (Số lượng)</span>
        </div>
    `;
    lucide.createIcons();
    
    setupDragAndDrop();
}

function setupDragAndDrop() {
    const items = document.querySelectorAll(".evidence-item");
    const zones = document.querySelectorAll(".target-dropzone");
    
    items.forEach(item => {
        item.addEventListener("dragstart", (e) => {
            item.classList.add("dragging");
            e.dataTransfer.setData("text/plain", item.id);
        });
        
        item.addEventListener("dragend", () => {
            item.classList.remove("dragging");
        });
        
        // Simple click matching for mobile/classroom pointer screen fallback
        item.addEventListener("click", () => {
            // Find target for this factor and auto-drop
            const factor = item.getAttribute("data-factor");
            handleDirectMatch(item.id, factor);
        });
    });
    
    zones.forEach(zone => {
        zone.addEventListener("dragover", (e) => {
            e.preventDefault();
            zone.classList.add("hovered");
        });
        
        zone.addEventListener("dragleave", () => {
            zone.classList.remove("hovered");
        });
        
        zone.addEventListener("drop", (e) => {
            e.preventDefault();
            zone.classList.remove("hovered");
            const itemId = e.dataTransfer.getData("text/plain");
            const factor = zone.parentNode.getAttribute("data-factor");
            
            handleDirectMatch(itemId, factor);
        });
    });
}

function handleDirectMatch(itemId, targetFactor) {
    const item = document.getElementById(itemId);
    if (!item) return;
    
    const itemFactor = item.getAttribute("data-factor");
    
    if (itemFactor === targetFactor) {
        // Match Correct
        const zone = document.getElementById(`zone-${targetFactor}`);
        zone.textContent = item.querySelector("span").textContent;
        zone.className = "target-dropzone matched";
        zone.style.background = "rgba(16, 185, 129, 0.15)";
        zone.style.borderColor = "var(--color-green)";
        zone.style.color = "var(--text-primary)";
        
        item.remove();
        matchedCount++;
        playSynthSound('success');
        
        if (matchedCount === 3) {
            // All matched -> Reveal Framework
            setTimeout(() => {
                document.getElementById("matchmakerSection").classList.add("hidden");
                document.getElementById("frameworkReveal").classList.remove("hidden");
                playSynthSound('success');
            }, 600);
        }
    } else {
        // Mistake
        playSynthSound('buzzer');
    }
}

// 3 Second Shield Countdown triggers
document.getElementById("btnTriggerShield").addEventListener("click", () => {
    const overlay = document.getElementById("shieldOverlay");
    overlay.classList.remove("hidden");
    
    let count = 3;
    document.getElementById("shieldCountdown").textContent = count;
    document.getElementById("shieldPrompt").textContent = "DỪNG LẠI";
    playSynthSound('breath');
    
    const interval = setInterval(() => {
        count--;
        if (count === 2) {
            document.getElementById("shieldCountdown").textContent = count;
            document.getElementById("shieldPrompt").textContent = "HÍT THỞ";
            playSynthSound('breath');
        } else if (count === 1) {
            document.getElementById("shieldCountdown").textContent = count;
            document.getElementById("shieldPrompt").textContent = "QUAN SÁT & CHỌN";
            playSynthSound('breath');
        } else if (count === 0) {
            clearInterval(interval);
            overlay.classList.add("hidden");
            // Completed shield
            playSynthSound('success');
        }
    }, 1500);
});


/* ==========================================================================
   PHASE 6: MINH CASE STUDY & DRAGGABLE RADAR CHART
   ========================================================================== */
let radarData = { S: 5, I: 4, N: 2 }; // Default values from Minh case
let activeHandle = null;

function initPhase6Radar() {
    radarData = { S: 5, I: 4, N: 2 };
    updateRadarChart();
    
    // Add event listeners on handles
    const handles = ['S', 'I', 'N'];
    handles.forEach(h => {
        const handle = document.getElementById(`handle-${h}`);
        
        // Touch events
        handle.addEventListener("mousedown", (e) => startRadarDrag(e, h));
        handle.addEventListener("touchstart", (e) => startRadarDrag(e, h), { passive: false });
    });
    
    window.addEventListener("mousemove", handleRadarDrag);
    window.addEventListener("touchmove", handleRadarDrag, { passive: false });
    window.addEventListener("mouseup", endRadarDrag);
    window.addEventListener("touchend", endRadarDrag);
}

function startRadarDrag(e, factor) {
    e.preventDefault();
    getAudioContext();
    activeHandle = factor;
}

function handleRadarDrag(e) {
    if (!activeHandle) return;
    
    const svg = document.getElementById("radarSvg");
    const rect = svg.getBoundingClientRect();
    
    // Client positions
    let clientX = e.clientX;
    let clientY = e.clientY;
    if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
        e.preventDefault(); // Prevent touch scroll
    }
    
    // Relative coordinates to SVG center (150, 150)
    const svgX = ((clientX - rect.left) / rect.width) * 300 - 150;
    const svgY = ((clientY - rect.top) / rect.height) * 300 - 150;
    
    // Calculate rating score (1 to 5) based on axis projection
    let rating = 1;
    
    if (activeHandle === 'S') {
        // S axis points straight UP: (0, -y)
        // Max radius is 100px corresponding to 5 points.
        const length = -svgY;
        rating = Math.max(1, Math.min(5, Math.round((length / 100) * 5)));
    } else if (activeHandle === 'I') {
        // I axis bottom-right (30 deg: cos=0.866, sin=0.5)
        const dotProduct = svgX * 0.866 + svgY * 0.5;
        rating = Math.max(1, Math.min(5, Math.round((dotProduct / 100) * 5)));
    } else if (activeHandle === 'N') {
        // N axis bottom-left (150 deg: cos=-0.866, sin=0.5)
        const dotProduct = svgX * -0.866 + svgY * 0.5;
        rating = Math.max(1, Math.min(5, Math.round((dotProduct / 100) * 5)));
    }
    
    radarData[activeHandle] = rating;
    updateRadarChart();
}

function endRadarDrag() {
    if (activeHandle) {
        activeHandle = null;
        playSynthSound('tick');
    }
}

function updateRadarChart() {
    const center = 150;
    
    // Score positions
    // Scale: 1 point = 20px radius
    const r_S = radarData.S * 20;
    const r_I = radarData.I * 20;
    const r_N = radarData.N * 20;
    
    // S coordinate: straight UP (angle = 270 deg / -90 deg)
    const x_S = center;
    const y_S = center - r_S;
    
    // I coordinate: bottom-right (angle = 30 deg)
    // cos(30)=0.866, sin(30)=0.5
    const x_I = center + r_I * 0.866;
    const y_I = center + r_I * 0.5;
    
    // N coordinate: bottom-left (angle = 150 deg)
    // cos(150)=-0.866, sin(150)=0.5
    const x_N = center - r_N * 0.866;
    const y_N = center + r_N * 0.5;
    
    // Update SVG handles
    document.getElementById("handle-S").setAttribute("cx", x_S);
    document.getElementById("handle-S").setAttribute("cy", y_S);
    
    document.getElementById("handle-I").setAttribute("cx", x_I);
    document.getElementById("handle-I").setAttribute("cy", y_I);
    
    document.getElementById("handle-N").setAttribute("cx", x_N);
    document.getElementById("handle-N").setAttribute("cy", y_N);
    
    // Update polygon path
    document.getElementById("radarPolygon").setAttribute("points", `${x_S},${y_S} ${x_I},${y_I} ${x_N},${y_N}`);
    
    // Update threat scoring output
    const score = radarData.S * radarData.I * radarData.N;
    let desc = "THẤP";
    let colorClass = "var(--color-green)";
    
    if (score >= 40) {
        desc = "CỰC KỲ NGUY HIỂM";
        colorClass = "var(--color-orange)";
    } else if (score >= 15) {
        desc = "TRUNG BÌNH CAO";
        colorClass = "var(--color-yellow)";
    }
    
    const dangerText = document.getElementById("dangerLevelText");
    dangerText.textContent = `${desc} (${score.toFixed(1)})`;
    dangerText.style.color = colorClass;
}


/* ==========================================================================
   PHASE 7: SILENT ACTION SIGNATURE & TIMERS
   ========================================================================== */
let silentTimerInterval = null;
let silentTimeLeft = 300; // 5 mins

function initPhase7Silence() {
    silentTimeLeft = 300;
    updateSilentTimerUI();
    
    if (silentTimerInterval) clearInterval(silentTimerInterval);
    
    // Start count down
    silentTimerInterval = setInterval(() => {
        silentTimeLeft--;
        if (silentTimeLeft <= 0) {
            clearInterval(silentTimerInterval);
            silentTimeLeft = 0;
            playSynthSound('success');
        }
        updateSilentTimerUI();
    }, 1000);
}

function updateSilentTimerUI() {
    const mins = Math.floor(silentTimeLeft / 60);
    const secs = silentTimeLeft % 60;
    const format = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    
    document.getElementById("silentTimer").textContent = format;
}

// Canvas Drawing logic for signature area
function setupCanvasSignature() {
    const canvas = document.getElementById("sigCanvas");
    if (!canvas) return;
    
    const ctx = canvas.getContext("2d");
    ctx.strokeStyle = "#06b6d4"; // Cyan glow path
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    
    let isDrawing = false;
    let lastX = 0;
    let lastY = 0;
    
    function draw(e) {
        if (!isDrawing) return;
        
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        
        // Handle coordinates for mouse or touch
        let clientX, clientY;
        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
            e.preventDefault();
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }
        
        const rect = canvas.getBoundingClientRect();
        // Scale to canvas physical resolution
        const canvasX = ((clientX - rect.left) / rect.width) * canvas.width;
        const canvasY = ((clientY - rect.top) / rect.height) * canvas.height;
        
        ctx.lineTo(canvasX, canvasY);
        ctx.stroke();
        
        lastX = canvasX;
        lastY = canvasY;
    }
    
    function startDraw(e) {
        isDrawing = true;
        
        let clientX, clientY;
        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }
        
        const rect = canvas.getBoundingClientRect();
        lastX = ((clientX - rect.left) / rect.width) * canvas.width;
        lastY = ((clientY - rect.top) / rect.height) * canvas.height;
        
        getAudioContext();
    }
    
    canvas.addEventListener("mousedown", startDraw);
    canvas.addEventListener("touchstart", startDraw);
    
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("touchmove", draw);
    
    canvas.addEventListener("mouseup", () => isDrawing = false);
    canvas.addEventListener("mouseleave", () => isDrawing = false);
    canvas.addEventListener("touchend", () => isDrawing = false);
    
    document.getElementById("btnClearSig").addEventListener("click", () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        playSynthSound('tick');
    });
}


/* ==========================================================================
   PHASE 8: ADAPTATION FOLDING & POWER OFF
   ========================================================================== */
document.getElementById("btnPowerOff").addEventListener("click", () => {
    // Simulated blackout transition
    const shell = document.getElementById("appShell");
    shell.style.transition = "all 0.8s ease";
    shell.style.filter = "brightness(0)";
    playSynthSound('buzzer');
    
    setTimeout(() => {
        shell.style.filter = "brightness(1)";
    }, 4000);
});


/* ==========================================================================
   GLOBAL TELEMETRY MASTER TIMERS
   ========================================================================== */
function startMasterTimer() {
    if (masterTimerInterval) clearInterval(masterTimerInterval);
    isTimerRunning = true;
    updateTimerPlayPauseBtn();
    
    masterTimerInterval = setInterval(() => {
        if (isTimerRunning) {
            masterTimeElapsed++;
            updateMasterTimerUI();
        }
    }, 1000);
}

function updateMasterTimerUI() {
    const mins = Math.floor(masterTimeElapsed / 60);
    const secs = masterTimeElapsed % 60;
    const format = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    
    document.getElementById("projTimerDisplay").textContent = format;
    document.getElementById("cockpitTimerText").textContent = format;
    
    // Add visual alerting if session exceeds 40 mins (2400 seconds)
    const projTimer = document.getElementById("projTimerDisplay");
    if (masterTimeElapsed >= 2400) {
        projTimer.classList.add("alerting");
    } else {
        projTimer.classList.remove("alerting");
    }
}

function updateTimerPlayPauseBtn() {
    const icon = document.getElementById("btnPlayPauseTimer").querySelector("i");
    if (isTimerRunning) {
        icon.setAttribute("data-lucide", "pause");
    } else {
        icon.setAttribute("data-lucide", "play");
    }
    lucide.createIcons();
}

// Controls
document.getElementById("btnPlayPauseTimer").addEventListener("click", () => {
    isTimerRunning = !isTimerRunning;
    updateTimerPlayPauseBtn();
    playSynthSound('tick');
});

document.getElementById("btnResetTimer").addEventListener("click", () => {
    masterTimeElapsed = 0;
    updateMasterTimerUI();
    playSynthSound('tick');
});


/* ==========================================================================
   GLOBAL LAYOUT & VIEW CONTROLS
   ========================================================================== */
function setupGlobalEventListeners() {
    // Mode toggles
    document.getElementById("btnSplitMode").addEventListener("click", () => {
        toggleLayoutMode('split');
    });
    
    document.getElementById("btnProjectorMode").addEventListener("click", () => {
        toggleLayoutMode('projector');
    });
    
    // Phase steppers controls on Teacher Cockpit
    document.getElementById("btnPrevPhase").addEventListener("click", () => {
        if (currentPhase > 1) goToPhase(currentPhase - 1);
    });
    
    document.getElementById("btnNextPhase").addEventListener("click", () => {
        if (currentPhase < totalPhases) goToPhase(currentPhase + 1);
    });
}

function toggleLayoutMode(mode) {
    const workspace = document.getElementById("workspace");
    const btnSplit = document.getElementById("btnSplitMode");
    const btnProjector = document.getElementById("btnProjectorMode");
    
    if (mode === 'split') {
        workspace.className = "workspace-grid split-layout";
        btnSplit.classList.add("active");
        btnProjector.classList.remove("active");
    } else {
        workspace.className = "workspace-grid projector-layout";
        btnProjector.classList.add("active");
        btnSplit.classList.remove("active");
    }
    
    playSynthSound('sonar');
}


/* ==========================================================================
   STATIC FALLBACK DATA (In case of JSON fetch failure)
   ========================================================================== */
const fallbackStaticData = {
  "lesson_info": {
    "title": "Chuyên án: Kẻ giật dây vô hình",
    "code": "8.004",
    "grade": "Lớp 8"
  },
  "phases": [
    { "index": 1, "name": "Mở khóa chuyên án" },
    { "index": 2, "name": "Nhận hồ sơ chuyên án" },
    { "index": 3, "name": "Khám nghiệm hiện trường" },
    { "index": 4, "name": "Giải mã tín hiệu cơ thể" },
    { "index": 5, "name": "Lập hồ sơ lý thuyết SIN" },
    { "index": 6, "name": "Bản đồ radar can thiệp" },
    { "index": 7, "name": "Thiết lập nhịp dừng thầm lặng" },
    { "index": 8, "name": "Nội tâm hóa cam kết" }
  ],
  "scenarios": [
    {},
    {
      "id": "SCN-2",
      "text": "Cả nhóm bạn thân đang hùa nhau nói tục để thể hiện độ 'ngầu'. Mọi người nhìn em và thúc giục: 'Ê, sao im thế? Nói đi chứ!'",
      "crowd_pressure": "85% học sinh chọn hùa theo nói tục để được thừa nhận.",
      "choices": {
        "1": "Chọn hùa theo nói tục để an toàn trong nhóm",
        "2": "Chọn im lặng theo ranh giới ứng xử của bản thân"
      }
    },
    {
      "id": "SCN-3",
      "text": "Cả nhóm bạn rủ mua một đôi giày hiệu đắt tiền đang là 'hot trend' để làm đồng phục nhóm. Nếu không mua, em sợ mình sẽ lạc lõng và bị xem là 'nhà quê'.",
      "crowd_pressure": "88% học sinh đòi bố mẹ mua bằng được để tránh bị coi thường.",
      "choices": {
        "1": "Chọn xin bố mẹ mua giày hiệu bằng được",
        "2": "Chọn từ chối mua và chấp nhận sự khác biệt"
      }
    },
    {
      "id": "SCN-4",
      "text": "Nhóm bạn thân lập một group chat riêng để bàn tán và tẩy chay một bạn học cùng lớp mà nhóm ghét. Mọi người liên tục nhắn tin rủ em cùng tham gia bình luận tiêu cực.",
      "crowd_pressure": "91% học sinh tham gia group chat tẩy chay để không bị tách biệt.",
      "choices": {
        "1": "Chọn nhắn tin bình luận tiêu cực theo đám đông",
        "2": "Chọn rời group chat hoặc im lặng bảo vệ bạn"
      }
    }
  ],
  "cards": [
    {
      "id": "CRD-2",
      "title": "Sợi dây Nói tục (Bạn thân cùng bàn)",
      "text": "Bạn thân ngồi cùng bàn trực tiếp rủ rê nói tục ngay trong lớp học hàng ngày."
    },
    {
      "id": "CRD-1",
      "title": "Sợi dây Group Chat (Tẩy chay học đường)",
      "text": "Group chat Facebook gồm 15 bạn trong lớp liên tục tinh tinh tin nhắn rủ tẩy chay."
    },
    {
      "id": "CRD-3",
      "title": "Sợi dây Giày hiệu (Trào lưu đồng phục)",
      "text": "Trào lưu mua giày hiệu đắt tiền làm đồng phục để được công nhận trong nhóm."
    }
  ],
  "questions": [
    { "id": "QUE-1", "text": "Nãy có ai định chọn B nhưng lại rụt tay chọn A vì sợ khác các bạn không?" },
    { "id": "QUE-2", "text": "Lúc thấy vạch 91% mọi người chọn hùa theo, cơ thể em có biểu hiện lo lắng, tim đập nhanh hay ngón tay lưỡng lự trước khi khoanh không?" },
    { "id": "QUE-3", "text": "Vì sao ở câu 3 (tẩy chay group chat), các em lại thấy khó chọn khác đám đông nhất so với câu 1?" },
    { "id": "QUE-4", "text": "Minh đang bị kéo mạnh nhất bởi biến số nào trong công thức SIN? Nhóm em đề xuất can thiệp tại điểm nào?" },
    { "id": "QUE-5", "text": "Sự tự chủ thực sự bắt đầu bằng một nhịp dừng thầm lặng." }
  ],
  "teacher_responses": [
    {
      "id": "RES-1",
      "question_ref": "QUE-1",
      "category": "Màu xanh (Rất phù hợp)",
      "student_answer": "Em định giơ tay chọn B nhưng thấy cả lớp chọn A nên em ngập ngừng hạ tay xuống.",
      "teacher_action": "Rất chính xác, đó chính là phản xạ tự nhiên của não bộ khi cảm giác mình sắp bị cô lập."
    },
    {
      "id": "RES-2",
      "question_ref": "QUE-1",
      "category": "Màu vàng (Cần làm rõ)",
      "student_answer": "Em thấy chọn theo các bạn cho vui.",
      "teacher_action": "Vui là một cảm giác, nhưng sâu bên trong, có phải em cũng sợ bị bạn bè nghĩ mình khác biệt?"
    },
    {
      "id": "RES-3",
      "question_ref": "QUE-1",
      "category": "Màu đỏ A (Gây nhiễu)",
      "student_answer": "[HS đùa nghịch chọc bạn bên cạnh]",
      "teacher_action": "Thám tử Nova tập trung vào hồ sơ biểu quyết cá nhân. Nghiêm túc."
    },
    {
      "id": "RES-4",
      "question_ref": "QUE-1",
      "category": "Màu đỏ B (Chống đối)",
      "student_answer": "Em chẳng sợ gì cả, em cứ chọn đại thôi.",
      "teacher_action": "Mạnh mẽ đấy. Nhưng cơ thể của em có thực sự bình tĩnh không? Hãy cùng xem ở phần tiếp theo."
    }
  ],
  "checkpoints": [
    {
      "phase": 1,
      "must_happen": "Học sinh khoanh đáp án tại C1-A trước khi biết khảo sát đa số 89%.",
      "recovery": "GV yêu cầu HS đặt bút khoanh ngay lập tức: '10 giây thám tử độc lập khoanh đáp án, bắt đầu!'"
    }
  ],
  "risks": [
    {
      "title": "Tranh cãi nhóm gây quá giờ (Pha 6)",
      "trigger": "Học sinh tranh luận lớn tiếng, đại diện nhóm lúng túng chưa viết được dòng nào khi timer trôi qua 3 phút.",
      "action": "GV tiến đến nhóm và nhắc nhở: 'Áp dụng quy chế thám tử đại diện bàn (Representative Decision). Thám tử cầm bút được quyền chốt đáp án cuối cùng ghi vào C2-C.'"
    }
  ]
};
